/**
 * context.dev lookups: Reddit search parser, Google Maps parser, and News search.
 * https://docs.context.dev — each call costs ~1 credit; results are cached in TiDB.
 */
import { env } from './env.js';

const BASE = 'https://api.context.dev/v1';

export interface RedditPost { title: string; url: string; subreddit: string; score: number; comments: number; postedAt?: string; snippet?: string }
export interface Place { name: string; rating: number | null; reviews: number; category?: string; image?: string | null; url: string; price?: string | null; lat: number | null; lng: number | null }
export interface NewsItem { title: string; url: string; source?: string; publishedAt?: string }

/** The free plan allows 2 concurrent requests per organization: queue locally and retry politely on 429. */
const MAX_CONCURRENT = Number(process.env.CONTEXT_DEV_CONCURRENCY ?? 2);
let active = 0;
const waiting: (() => void)[] = [];
async function acquire() {
  if (active < MAX_CONCURRENT) {
    active++;
    return;
  }
  await new Promise<void>((resolve) => waiting.push(resolve));
  active++;
}
function release() {
  active--;
  waiting.shift()?.();
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(path: string, body: unknown, timeoutMs = 40000): Promise<any> {
  if (!env.contextKey) throw new Error('CONTEXT_DEV_API_KEY is not set');
  for (let attempt = 0; ; attempt++) {
    await acquire();
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    let res: Response;
    let data: any;
    try {
      res = await fetch(`${BASE}${path}`, {
        method: 'POST',
        signal: ctl.signal,
        headers: { Authorization: `Bearer ${env.contextKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      data = await res.json().catch(() => ({}));
    } finally {
      clearTimeout(t);
      release();
    }
    if (res.status === 429 && attempt < 5) {
      const wait = Number(res.headers.get('retry-after') ?? 0) * 1000 || 800 * (attempt + 1);
      await sleep(Math.min(wait, 8000));
      continue;
    }
    if (!res.ok) throw new Error(`context.dev ${path} ${res.status}: ${data?.message ?? ''}`.slice(0, 240));
    return data;
  }
}

function parsed(data: any) {
  const p = data?.parsed;
  if (!p?.success) throw new Error(`context.dev parse failed: ${JSON.stringify(p?.error ?? p?.code ?? 'unknown').slice(0, 160)}`);
  return p.data;
}

export async function redditSearch(query: string, subreddit: string, limit = 12): Promise<RedditPost[]> {
  const url = `https://www.reddit.com/r/${subreddit}/search?q=${encodeURIComponent(query)}&restrict_sr=1&sort=relevance&t=all`;
  const data = parsed(await post('/web/scrape', { url, formats: { parse: true }, parseParams: { type: 'prebuilt', parser: 'reddit-search', limit } }));
  return (data.posts ?? []).map((p: any) => ({
    title: String(p.title ?? '').trim(),
    url: String(p.url ?? '').startsWith('http') ? p.url : `https://www.reddit.com${p.url ?? ''}`,
    subreddit: p.subreddit ?? subreddit,
    score: Number(p.score ?? 0),
    comments: Number(p.comment_count ?? 0),
    postedAt: p.posted_at ?? undefined,
    snippet: typeof p.body === 'string' ? p.body.slice(0, 400) : undefined,
  }));
}

export async function googleMaps(query: string): Promise<Place[]> {
  const url = `https://www.google.com/maps/search/${encodeURIComponent(query).replace(/%20/g, '+')}/`;
  const data = parsed(await post('/web/scrape', { url, formats: { parse: true }, parseParams: { type: 'prebuilt', parser: 'google-maps' } }, 60000));
  return (data.results ?? []).map((r: any) => ({
    name: r.name ?? '',
    rating: r.rating ?? null,
    reviews: Number(r.number_of_reviews ?? 0),
    category: Array.isArray(r.google_category) ? r.google_category[0] : undefined,
    image: r.google_image ?? null,
    url: r.google_maps_url ?? '',
    price: r.google_price_range_dollar_sign ?? null,
    lat: r.latitude ?? null,
    lng: r.longitude ?? null,
  }));
}

export async function news(query: string, limit = 10): Promise<NewsItem[]> {
  let data: any;
  try {
    data = await post('/news/search', { searchBy: { type: 'natural_language', query }, sortBy: 'newest', limit });
  } catch {
    data = await post('/news/search', { searchBy: { type: 'natural_language', query }, limit });
  }
  return (data.data ?? []).map((a: any) => ({
    title: String(a.title ?? '').trim(),
    url: a.url,
    source: typeof a.source === 'object' ? a.source?.name ?? a.source?.domain : a.source,
    publishedAt: a.published_at ?? undefined,
  }));
}
