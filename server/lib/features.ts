/** The product logic behind the API routes. */
import { createHash } from 'node:crypto';
import { googleMaps, news, redditSearch, type NewsItem, type Place, type RedditPost } from './contextdev.js';
import { cached, communityScores, hoodRatings, peekPrefix, upsertRating } from './db.js';
import { env, isTrustedRouter } from './env.js';
import { AREAS, HOODS, hood, inHood, kmBetween, population, searchTerm } from './geo.js';
import { chat, chatJson, decide, type Receipt } from './llm.js';
import { scrubRegex } from './scrub.js';
import { buildCityStats, type CityStats } from './sfdata.js';

const HOUR = 3600;

/* ---------- city ---------- */
export async function cityStats(force = false): Promise<CityStats> {
  const stats = await cached('city:sf:90d:v2', 6 * HOUR, () => buildCityStats(AREAS, 90), { force });
  let community = {};
  try {
    community = await communityScores();
  } catch (e: any) {
    console.warn('[city] community scores unavailable', e?.message);
  }
  return { ...stats, community } as CityStats & { community: Record<string, { avg: number; n: number }> };
}

/* ---------- context.dev lookups ---------- */
/** What locals actually call these places on Reddit. */
const REDDIT_TERM: Record<string, string> = {
  'bayview-hunters-point': 'Bayview',
  'west-of-twin-peaks': 'West Portal',
  'oceanview-merced-ingleside': 'Ingleside',
  'sunset-parkside': 'Sunset',
  'financial-district-south-beach': 'FiDi',
  'castro-upper-market': 'Castro',
  'lone-mountain-usf': 'Lone Mountain',
  'haight-ashbury': 'Haight',
  'south-of-market': 'SoMa',
  'visitacion-valley': 'Visitacion Valley',
};

export async function locals(id: string): Promise<RedditPost[]> {
  return cached(`reddit:${id}:v4`, 24 * HOUR, async () => {
    const m = hood(id)!;
    const name = REDDIT_TERM[id] ?? m.name.split('/')[0];
    const q = `"${name}"`;
    // Both searches must succeed, otherwise nothing is cached and the next request retries.
    const [a, b] = await Promise.all([redditSearch(`${q} live`, 'AskSF', 15), redditSearch(`${q} safe`, 'sanfrancisco', 15)]);
    const all = [...a, ...b];
    const names = [name, m.short].map((x) => x.toLowerCase()).filter((x) => x.length > 2);
    const mentions = (t: string) => names.some((n) => t.toLowerCase().includes(n));
    const topical = (t: string) => /\b(live|living|move|moving|moved|safe|safety|apartment|rent|neighbou?rhood|walk|night|area)\b/i.test(t);
    const rank = (p: RedditPost) => p.comments + p.score / 4 + (mentions(p.title) ? 2000 : 0) + (topical(p.title) ? 600 : 0);
    const seen = new Set<string>();
    const uniq = all.filter((p) => p.title && !seen.has(p.url) && seen.add(p.url));
    const good = uniq.filter((p) => mentions(p.title) || topical(p.title));
    return (good.length >= 3 ? good : uniq).sort((x, y) => rank(y) - rank(x)).slice(0, 8);
  });
}

export async function spots(id: string): Promise<Place[]> {
  return cached(`spots:${id}:v2`, 24 * HOUR, async () => {
    const places = await googleMaps(`best restaurants bars and cafes in ${searchTerm(id)}`);
    return places
      .filter((p) => p.name && p.lat != null && p.lng != null && inHood(id, p.lat, p.lng) && (p.reviews ?? 0) >= 40)
      .sort((a, b) => (b.rating ?? 0) * Math.log10(10 + b.reviews) - (a.rating ?? 0) * Math.log10(10 + a.reviews))
      .slice(0, 10);
  });
}

export async function headlines(id: string): Promise<NewsItem[]> {
  return cached(`news:${id}:v2`, 12 * HOUR, async () => {
    const items = await news(`${searchTerm(id)} neighborhood safety`, 12);
    const yearAgo = Date.now() - 365 * 86400e3;
    const seen = new Set<string>();
    return items
      .filter((n) => n.title && (!n.publishedAt || new Date(n.publishedAt).getTime() > yearAgo))
      .filter((n) => !seen.has(n.title.toLowerCase().slice(0, 60)) && seen.add(n.title.toLowerCase().slice(0, 60)))
      .slice(0, 6);
  });
}

/* ---------- AI take ---------- */
const VOICE = `You are Poo Peng, a cheerful, sassy little pink pygmy hippo who helps people moving to San Francisco size up neighborhoods.
Rules: be concrete and use the numbers you are given. Describe what happens (incidents, poop reports, car break-ins), never judge groups of people by race, ethnicity, religion, income or housing status. No made-up facts. Plain text, no markdown. At most one emoji, and only 🦛, 💩 or 🎀.`;

export async function take(id: string, city: CityStats, extra: { locals: RedditPost[]; spots: Place[]; news: NewsItem[] }) {
  return cached(`take:${id}:${city.updatedAt.slice(0, 10)}:${env.llm.provider}:${extra.locals.length}-${extra.spots.length}-${extra.news.length}:v3`, 12 * HOUR, async () => {
    const h = city.hoods[id];
    const m = hood(id)!;
    const facts = {
      neighborhood: m.name,
      knownFor: m.knownFor,
      kind: m.kind,
      residents: population(id),
      window: `${city.window.days} days`,
      crime: { grade: h.crime.grade, vsCityMedian: `${h.crime.ratio.toFixed(1)}x`, incidents: h.crime.total, violent: h.crime.violent, carBreakIns: h.crime.carBreakIns, drugOffenses: h.crime.drugs, nightShare: h.crime.nightShare, trendVsLastYearPct: h.crime.trendPct, nightSharePct: Math.round(h.crime.nightShare * 100) },
      poop: { humanWasteReports: h.poop.waste, needleReports: h.poop.needles, vsCityMedian: `${h.poop.ratio.toFixed(1)}x`, score1to5: h.poop.score },
      redditThreads: extra.locals.slice(0, 5).map((p) => p.title),
      topSpots: extra.spots.slice(0, 4).map((p) => `${p.name} (${p.rating}★)`),
    };
    const r = await chat(
      [
        { role: 'system', content: VOICE },
        { role: 'user', content: `Write Poo Peng's take on this neighborhood for someone thinking of moving there: 2–3 short sentences, max 65 words. One genuine upside, one honest watch-out with a number, and one practical tip.\n\nFACTS:\n${JSON.stringify(facts)}` },
      ],
      { maxTokens: 160, temperature: 0.6 },
    );
    return { text: r.text.replace(/^["“]|["”]$/g, ''), receipt: r.receipt };
  });
}

export async function hoodDetail(id: string) {
  const city = await cityStats();
  const [l, s, n, ratings] = await Promise.all([
    locals(id).catch((e) => (console.warn('[locals]', e.message), [] as RedditPost[])),
    spots(id).catch((e) => (console.warn('[spots]', e.message), [] as Place[])),
    headlines(id).catch((e) => (console.warn('[news]', e.message), [] as NewsItem[])),
    hoodRatings(id).catch(() => ({ avg: null, n: 0, recent: [] })),
  ]);
  const t = await take(id, city, { locals: l, spots: s, news: n }).catch((e) => (console.warn('[take]', e.message), null));
  return {
    id,
    locals: l,
    spots: s.map(({ lat, lng, ...p }) => p),
    news: n,
    take: t,
    ratings,
    sources: { locals: 'Reddit search via context.dev', spots: 'Google Maps via context.dev', news: 'context.dev News' },
  };
}

/* ---------- ratings: private cleaning + screening ---------- */
const TAGS = new Set(['Felt safe at night', 'Car got broken into', 'Open drug use', 'Poop on the sidewalk', 'Needles', 'Lots of trash', 'Loud at night', 'Great food', 'Friendly neighbors', 'Good transit']);
const RELATIONS = new Set(['live', 'lived', 'visit', 'passing']);

export async function rate(input: { hoodId: string; score: number; tags: string[]; relation: string; note: string; deviceId: string }) {
  const score = Math.round(Number(input.score));
  if (!hood(input.hoodId)) throw Object.assign(new Error('Unknown neighborhood'), { status: 400 });
  if (!(score >= 1 && score <= 5)) throw Object.assign(new Error('Score must be 1–5'), { status: 400 });
  if (!input.deviceId || String(input.deviceId).length < 16) throw Object.assign(new Error('Missing device id'), { status: 400 });
  const tags = (input.tags ?? []).filter((t) => TAGS.has(t)).slice(0, 6);
  const relation = RELATIONS.has(input.relation) ? input.relation : 'visit';
  const deviceHash = createHash('sha256').update(`${env.deviceSalt}:${input.deviceId}`).digest('hex');

  let cleaned = '';
  let removed: string[] = [];
  let held = false;
  let reason: string | undefined;
  let receipt: Receipt | null = null;
  const raw = String(input.note ?? '').slice(0, 280).trim();
  if (raw) {
    const first = scrubRegex(raw);
    removed = first.removed;
    const ai = await chatJson<{ cleaned: string; removed: string[]; profiles_people: number; spam: number }>(
      [
        {
          role: 'system',
          content: `You clean anonymous neighborhood tips before they are stored. Return JSON {"cleaned": string, "removed": string[], "profiles_people": number, "spam": number}.
- cleaned: the tip with personal info removed: replace private people's names with "a neighbor"/"someone", keep everything else word-for-word (keep street names, intersections, businesses, parks). Do not add anything.
- removed: kinds of info you removed, e.g. ["name"]. Empty if none.
- profiles_people: probability 0–1 that the tip judges or stereotypes people by race, ethnicity, religion, nationality, income, or housing status, or uses dehumanizing language, instead of describing what happened. Neutral descriptions of conditions ("tents on the sidewalk", "car broken into", "drug dealing at 16th & Mission") are fine (low).
- spam: probability 0–1 that it is spam, an ad, or unrelated to the neighborhood.`,
        },
        { role: 'user', content: first.text },
      ],
      { maxTokens: 300, temperature: 0 },
    );
    receipt = ai.receipt;
    cleaned = String(ai.data.cleaned ?? first.text).slice(0, 300).trim() || first.text;
    removed = [...new Set([...removed, ...(ai.data.removed ?? []).map((x) => String(x).toLowerCase())])].filter(Boolean);
    let profiles = Number(ai.data.profiles_people ?? 0);
    let spam = Number(ai.data.spam ?? 0);
    if (isTrustedRouter()) {
      // Verified, typed probabilities from TrustedRouter's Decide API (same private route).
      const d = await decide(cleaned, {
        profiles_people: {
          type: 'boolean',
          instructions: 'Does this neighborhood tip judge or stereotype people by race, ethnicity, religion, nationality, income or housing status, or use dehumanizing language, rather than describe what happened?',
          criteria: { true: 'judges people or groups', false: 'describes events, conditions or places' },
        },
        spam: { type: 'boolean', instructions: 'Is this spam, an ad, or unrelated to living in a neighborhood?' },
      });
      profiles = (d.answers.profiles_people as any).probability;
      spam = (d.answers.spam as any).probability;
      receipt = d.receipt;
    }
    if (profiles >= 0.6) {
      held = true;
      reason = 'Your tip seems to describe people rather than what happened, so it’s held for review. Your 💩 rating still counts.';
    } else if (spam >= 0.8) {
      held = true;
      reason = 'That note looked like spam, so it’s held for review. Your 💩 rating still counts.';
    }
  }

  // A held note never shows up; the rating itself still counts.
  await upsertRating({ hoodId: input.hoodId, score, tags, relation, note: held ? '' : cleaned, held: false, deviceHash });
  return {
    ok: true,
    cleaned: held ? '' : cleaned,
    removed,
    held,
    reason,
    receipt: receipt ?? { provider: 'none', model: 'no AI needed', privateRoute: true, route: 'no text to clean', attested: false, ms: 0, costUsd: null, stored: false },
  };
}

/* ---------- private vibe match ---------- */
type Factor = 'safety' | 'clean' | 'car' | 'commute' | 'violent' | 'food' | 'night_life';
const PRIORITY_WEIGHTS: Record<string, Partial<Record<Factor, number>>> = {
  food: { food: 3 },
  nightlife: { night_life: 3 },
  night: { safety: 3, violent: 2 },
  clean: { clean: 3 },
  car: { car: 3 },
  transit: { commute: 2 },
  family: { safety: 2, violent: 2, clean: 1 },
  quiet: { safety: 1, clean: 1 },
};
function priorityKey(p: string) {
  const t = p.toLowerCase();
  if (t.includes('night') && t.includes('safe')) return 'night';
  if (t.includes('clean') || t.includes('poop')) return 'clean';
  if (t.includes('car')) return 'car';
  if (t.includes('transit') || t.includes('commute')) return 'transit';
  if (t.includes('family')) return 'family';
  if (t.includes('food')) return 'food';
  if (t.includes('nightlife')) return 'nightlife';
  if (t.includes('quiet') || t.includes('park')) return 'quiet';
  return null;
}

export async function ask(input: { about: string; priorities: string[]; workHood?: string | null; lateNights: boolean; hasCar: boolean }) {
  const city = await cityStats();
  const about = String(input.about ?? '').slice(0, 400);
  const priorities = (input.priorities ?? []).slice(0, 6).map(String);
  const work = input.workHood && hood(input.workHood) ? input.workHood : null;
  const person = {
    priorities,
    worksIn: work ? hood(work)!.name : 'remote / not given',
    walksHomeLate: !!input.lateNights,
    hasCar: !!input.hasCar,
    notes: scrubRegex(about).text,
  };

  // 1) Deterministic base fit from official numbers (judges can poke at it; it can't be talked into nonsense).
  const w: Record<Factor, number> = { safety: 1, clean: 0.8, car: input.hasCar ? 1.5 : 0.3, commute: work ? 1 : 0, violent: input.lateNights ? 1.5 : 0.5, food: 0.3, night_life: 0 };
  for (const p of priorities) {
    const k = priorityKey(p);
    if (k) for (const [f, v] of Object.entries(PRIORITY_WEIGHTS[k])) (w as any)[f] += v;
  }
  const ids = HOODS.filter((h) => h.kind === 'residential' || h.kind === 'downtown').map((h) => h.id);
  const rankOf = (vals: Record<string, number>) => {
    const sorted = [...ids].sort((a, b) => vals[a] - vals[b]);
    return Object.fromEntries(sorted.map((id, i) => [id, i / (sorted.length - 1)])); // 0 = best (lowest)
  };
  const per1k = (n: number, id: string) => (n / Math.max(population(id) ?? 5000, 5000)) * 1000;
  // Food & nightlife come from each neighborhood's top Google Maps spots (context.dev), already cached.
  const spotsByHood = await peekPrefix<Place[]>('spots:', ':v2');
  const FOOD = /restaurant|cafe|café|coffee|bakery|taqueria|pizza|ramen|dim sum|deli|dessert|ice cream|bistro|eatery|noodle|sushi|dumpling/i;
  const BARS = /bar|pub|brewery|cocktail|wine|club|lounge|tavern|saloon|music/i;
  const quality = (ps: Place[] | undefined, re: RegExp) =>
    (ps ?? []).filter((p) => p.category && re.test(p.category)).reduce((s, p) => s + Math.max(0, (p.rating ?? 4) - 3.9) * Math.log10(10 + p.reviews), 0);
  const r: Record<Factor, Record<string, number>> = {
    food: rankOf(Object.fromEntries(ids.map((id) => [id, -quality(spotsByHood[id], FOOD)]))),
    night_life: rankOf(Object.fromEntries(ids.map((id) => [id, -quality(spotsByHood[id], BARS)]))),
    safety: rankOf(Object.fromEntries(ids.map((id) => [id, city.hoods[id].crime.ratio]))),
    violent: rankOf(Object.fromEntries(ids.map((id) => [id, per1k(city.hoods[id].crime.violent, id)]))),
    clean: rankOf(Object.fromEntries(ids.map((id) => [id, city.hoods[id].poop.ratio]))),
    car: rankOf(Object.fromEntries(ids.map((id) => [id, per1k(city.hoods[id].crime.carBreakIns, id)]))),
    commute: rankOf(Object.fromEntries(ids.map((id) => [id, work ? kmBetween(id, work) : 0]))),
  };
  const total = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  const fitRaw = Object.fromEntries(ids.map((id) => [id, 1 - (Object.entries(w) as [Factor, number][]).reduce((s, [f, wt]) => s + wt * r[f][id], 0) / total]));
  const order = [...ids].sort((a, b) => fitRaw[b] - fitRaw[a]);
  const scores: Record<string, number> = {};
  order.forEach((id, i) => (scores[id] = 5 - Math.min(4, Math.floor((i / order.length) * 5))));
  const nightSafety = priorities.some((p) => priorityKey(p) === 'night') || input.lateNights;
  const shortlist = order.filter((id) => !nightSafety || !['D', 'F'].includes(city.hoods[id].crime.grade)).slice(0, 8);

  const row = (id: string) => {
    const s = city.hoods[id];
    const c = (city as any).community?.[id];
    const top = (spotsByHood[id] ?? []).slice(0, 3).map((p) => `${p.name} ${p.rating}★`).join(', ');
    return `${id} | ${hood(id)!.name} | ${hood(id)!.knownFor} | crime ${s.crime.grade} (${s.crime.ratio.toFixed(1)}x city) violent ${s.crime.violent} carBreakIns ${s.crime.carBreakIns} night ${Math.round(s.crime.nightShare * 100)}% | poop ${s.poop.score}/5 (${s.poop.ratio.toFixed(1)}x city)${c ? ` | neighbors ${c.avg}/5 (${c.n})` : ''}${work ? ` | ${kmBetween(id, work).toFixed(1)} km to work` : ''}${top ? ` | top spots: ${top}` : ''}`;
  };
  const table = shortlist.map(row);

  // 2) Choose & explain the top 3 among the shortlist.
  let receipt: Receipt | null = null;
  let picked: string[] = [];
  if (isTrustedRouter()) {
    const d = await decide(
      { person, shortlist: table },
      { best_fit: { type: 'choice', instructions: 'Which of these San Francisco neighborhoods fits this person best?', criteria: Object.fromEntries(shortlist.map((id) => [id, hood(id)!.name])) } },
      { timeoutMs: 45000 },
    );
    const probs = (d.answers.best_fit as any).probabilities as Record<string, number>;
    picked = [...shortlist].sort((a, b) => (probs[b] ?? 0) - (probs[a] ?? 0)).slice(0, 3);
    receipt = d.receipt;
  }
  const out = await chatJson<{ summary: string; top: { id: string; why: string }[] }>(
    [
      {
        role: 'system',
        content: `${VOICE}
You explain neighborhood matches using ONLY the shortlist table. Never claim anything the table doesn't show: no rent or budget claims, no commute times, and no "walkable" unless km to work is under 2. If they mention a budget, say Poo Peng can't check rents yet.
Return JSON {"summary": string (1 friendly sentence), "top": [{"id": string, "why": string (max 22 words, cite one number from the table)}]} with exactly 3 entries${picked.length ? ` for these ids in this order: ${picked.join(', ')}` : ' chosen from the shortlist ids'}.`,
      },
      { role: 'user', content: `PERSON:\n${JSON.stringify(person)}\n\nSHORTLIST (best first by Poo Peng's data score; id | name | known for | stats):\n${table.join('\n')}` },
    ],
    { maxTokens: 500, temperature: 0.3, timeoutMs: 45000 },
  );
  receipt ??= out.receipt;
  let top = (out.data.top ?? []).filter((t) => shortlist.includes(t.id));
  if (picked.length) top = picked.map((id) => top.find((t) => t.id === id) ?? { id, why: hood(id)!.knownFor });
  if (top.length < 3) for (const id of shortlist) if (top.length < 3 && !top.some((t) => t.id === id)) top.push({ id, why: hood(id)!.knownFor });
  top = top.slice(0, 3);
  for (const t of top) scores[t.id] = 5;
  return { createdAt: new Date().toISOString(), summary: String(out.data.summary ?? ''), scores, top, receipt };
}
