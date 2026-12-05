#!/usr/bin/env node
// Poo Peng research sub-agent. Runs INSIDE a boat.dev sandbox (Node 18+, no dependencies).
//
// The brain is qwen/qwen4-max on TrustedRouter. Keys come from boat.dev custom APIs: the sandbox sees
// TRUSTEDROUTER_KEY / CONTEXT_DEV_KEY (placeholders when boat's AI credentials proxy is on) and the matching
// *_BASE_URL, so real keys never enter the sandbox. Only public data is handled here: a neighborhood name
// and public web pages. User prompts from the app never reach this agent.
//
// Usage: HOOD_ID=mission HOOD_NAME="Mission District" node agent.mjs  → writes out/brief.json
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.OUT_DIR ?? join(here, '..', 'out');
const HOOD_ID = process.env.HOOD_ID;
const HOOD_NAME = process.env.HOOD_NAME;
const DATASF_NAME = process.env.DATASF_NAME ?? HOOD_NAME; // the "analysis_neighborhood" name in DataSF
if (!HOOD_ID || !HOOD_NAME) throw new Error('HOOD_ID and HOOD_NAME are required');

const TR_BASE = (process.env.TRUSTEDROUTER_KEY_BASE_URL ?? 'https://api.trustedrouter.com/v1').replace(/\/$/, '');
const TR_KEY = process.env.TRUSTEDROUTER_KEY;
const CD_BASE = (process.env.CONTEXT_DEV_KEY_BASE_URL ?? 'https://api.context.dev/v1').replace(/\/$/, '');
const CD_KEY = process.env.CONTEXT_DEV_KEY;
const MODEL = process.env.RESEARCH_MODEL ?? 'qwen/qwen4-max';
const MAX_STEPS = Number(process.env.MAX_STEPS ?? 14);
// Honest receipt: which gateway actually served the model (the orchestrator labels boat runs explicitly).
const GATEWAY = process.env.LLM_GATEWAY ?? (TR_BASE.includes('trustedrouter.com') ? 'TrustedRouter' : new URL(TR_BASE).host);
const MAX_TOOL_CHARS = 7000;
// Optional provider-specific fields, e.g. '{"chat_template_kwargs":{"enable_thinking":false}}' for vLLM-style hosts.
const EXTRA_BODY = process.env.EXTRA_BODY ? JSON.parse(process.env.EXTRA_BODY) : {};

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const clip = (s, n = MAX_TOOL_CHARS) => (s.length > n ? `${s.slice(0, n)}\n…[truncated]` : s);

async function http(url, { method = 'GET', headers = {}, body, timeoutMs = 45000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
      if (res.status === 429 && attempt < 4) {
        await new Promise((r) => setTimeout(r, (Number(res.headers.get('retry-after')) || 2) * 1000));
        continue;
      }
      const text = await res.text();
      if (!res.ok) throw new Error(`${method} ${url} → ${res.status}: ${text.slice(0, 300)}`);
      return text ? JSON.parse(text) : {};
    }
  } finally {
    clearTimeout(t);
  }
}

const cd = (path, body) => http(`${CD_BASE}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${CD_KEY}` }, body, timeoutMs: 60000 });

// ---------------- tools ----------------
const TOOLS = {
  async web_search({ query }) {
    const d = await cd('/web/search', { query });
    return (d.results ?? []).slice(0, 8).map((r) => ({ url: r.url, title: r.title, description: r.description }));
  },
  async read_page({ url }) {
    const d = await cd('/web/scrape', { url, formats: { markdown: true } });
    return { url, markdown: clip(d.markdown?.data ?? d.markdown?.markdown ?? '', 6000) };
  },
  async reddit_search({ query, subreddit = 'AskSF' }) {
    const url = `https://www.reddit.com/r/${encodeURIComponent(subreddit)}/search?q=${encodeURIComponent(query)}&restrict_sr=1&sort=relevance&t=year`;
    const d = await cd('/web/scrape', { url, formats: { parse: true }, parseParams: { type: 'prebuilt', parser: 'reddit-search', limit: 10 } });
    return (d.parsed?.data?.posts ?? []).map((p) => ({ title: p.title, url: p.url, comments: p.comment_count, postedAt: p.posted_at, body: clip(String(p.body ?? ''), 500) }));
  },
  async news_search({ query }) {
    const d = await cd('/news/search', { searchBy: { type: 'natural_language', query }, limit: 8 });
    return (d.data ?? []).map((a) => ({ title: a.title, url: a.url, source: typeof a.source === 'object' ? a.source?.name : a.source, publishedAt: a.published_at, description: a.description }));
  },
  /** Official DataSF numbers: last 90 days vs the 90 days before (no key needed). */
  async city_stats() {
    const now = Date.now();
    const iso = (t) => new Date(t).toISOString().slice(0, 19);
    const w = (from, to, col) => `${col} between '${iso(from)}' and '${iso(to)}'`;
    const q = (base, params) => http(`${base}?${new URLSearchParams(params)}`);
    const hood = DATASF_NAME.replace(/'/g, "''");
    const windows = [
      ['last_90_days', now - 90 * 86400e3, now],
      ['previous_90_days', now - 180 * 86400e3, now - 90 * 86400e3],
    ];
    const out = {};
    for (const [label, from, to] of windows) {
      const [crime, waste] = await Promise.all([
        q('https://data.sf.gov/resource/wg3w-h783.json', {
          $select: 'incident_category, count(distinct incident_id) as n',
          $where: `${w(from, to, 'incident_datetime')} AND analysis_neighborhood='${hood}' AND report_type_code in ('II','VI')`,
          $group: 'incident_category',
          $order: 'n DESC',
          $limit: '8',
        }),
        q('https://data.sf.gov/resource/vw6y-z8j6.json', {
          $select: 'service_details, count(*) as n',
          $where: `${w(from, to, 'requested_datetime')} AND analysis_neighborhood='${hood}' AND service_details in ('human_waste_or_urine','needles_less_than_20')`,
          $group: 'service_details',
        }),
      ]);
      out[label] = { topCrimeCategories: crime, sidewalkReports: waste };
    }
    // Do the arithmetic here so the model never has to: per-category change with an explicit direction.
    const asMap = (rows, key) => Object.fromEntries((rows ?? []).map((r) => [r[key], Number(r.n)]));
    const change = (a, b) => {
      const d = a - b;
      const pct = b ? Math.round((d / b) * 100) : null;
      return { last90: a, previous90: b, change: d, direction: d > 0 ? 'up' : d < 0 ? 'down' : 'flat', pct };
    };
    const crimeNow = asMap(out.last_90_days.topCrimeCategories, 'incident_category');
    const crimeBefore = asMap(out.previous_90_days.topCrimeCategories, 'incident_category');
    const wasteNow = asMap(out.last_90_days.sidewalkReports, 'service_details');
    const wasteBefore = asMap(out.previous_90_days.sidewalkReports, 'service_details');
    const changes = {
      crimeByCategory: Object.fromEntries([...new Set([...Object.keys(crimeNow), ...Object.keys(crimeBefore)])].map((k) => [k, change(crimeNow[k] ?? 0, crimeBefore[k] ?? 0)])),
      humanWasteReports: change(wasteNow.human_waste_or_urine ?? 0, wasteBefore.human_waste_or_urine ?? 0),
      needleReports: change(wasteNow.needles_less_than_20 ?? 0, wasteBefore.needles_less_than_20 ?? 0),
    };
    return {
      neighborhood: DATASF_NAME,
      source: 'DataSF: SFPD incident reports (wg3w-h783) and SF 311 cases (vw6y-z8j6)',
      note: 'Use `changes` for comparisons: `direction` is already computed (up/down/flat), do not recompute.',
      changes,
    };
  },
};

const TOOL_SPECS = [
  { name: 'web_search', description: 'Search the web. Returns URLs, titles and descriptions.', parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'read_page', description: 'Read a public web page as Markdown.', parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } },
  { name: 'reddit_search', description: 'Search a subreddit (default AskSF; also try sanfrancisco). Returns posts with comment counts and text.', parameters: { type: 'object', properties: { query: { type: 'string' }, subreddit: { type: 'string' } }, required: ['query'] } },
  { name: 'news_search', description: 'Search recent news articles.', parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'city_stats', description: 'Official DataSF counts for this neighborhood: top crime categories and 311 human-waste/needle reports, last 90 days vs the 90 days before.', parameters: { type: 'object', properties: {} } },
  {
    name: 'save_brief',
    description: 'Save the final research brief. Call exactly once at the end.',
    parameters: {
      type: 'object',
      required: ['summary', 'safetyTrend', 'whatsChanging', 'livingTips', 'bestFor', 'watchOutFor', 'sources'],
      properties: {
        summary: { type: 'string', description: '3–4 sentences for someone thinking of moving here.' },
        safetyTrend: {
          type: 'object',
          required: ['direction', 'evidence', 'sources'],
          properties: { direction: { type: 'string', enum: ['improving', 'worsening', 'steady', 'unclear'] }, evidence: { type: 'string' }, sources: { type: 'array', items: { type: 'string' } } },
        },
        whatsChanging: { type: 'array', items: { type: 'object', required: ['item', 'source'], properties: { item: { type: 'string' }, date: { type: 'string' }, source: { type: 'string' } } } },
        livingTips: { type: 'array', items: { type: 'object', required: ['tip', 'source'], properties: { tip: { type: 'string' }, source: { type: 'string' } } } },
        bestFor: { type: 'array', items: { type: 'string' } },
        watchOutFor: { type: 'array', items: { type: 'string' } },
        sources: { type: 'array', items: { type: 'object', required: ['url', 'title', 'kind'], properties: { url: { type: 'string' }, title: { type: 'string' }, kind: { type: 'string', enum: ['news', 'reddit', 'city', 'web'] }, date: { type: 'string' } } } },
      },
    },
  },
];

// ---------------- LLM loop (TrustedRouter, OpenAI-compatible tool calling) ----------------
async function chat(messages) {
  const t0 = Date.now();
  const data = await http(`${TR_BASE}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TR_KEY}` },
    timeoutMs: 120000,
    body: {
      model: MODEL,
      messages,
      tools: TOOL_SPECS.map((t) => ({ type: 'function', function: t })),
      tool_choice: 'auto',
      max_tokens: 4000,
      temperature: 0.3,
      provider: { min_privacy: process.env.TR_MIN_PRIVACY ?? 'no_store' }, // fail closed if no no-store route exists
      ...EXTRA_BODY,
    },
  });
  const routing = data?.trustedrouter?.routing;
  log(`llm ${MODEL} ${Date.now() - t0}ms${routing?.selected_provider ? ` via ${routing.selected_provider}` : ''}`);
  const choice = data.choices?.[0] ?? {};
  return { message: choice.message ?? { role: 'assistant', content: '' }, finish: choice.finish_reason };
}

/** Some hosts answer with the brief as JSON text instead of a tool call; accept it if it has the right shape. */
function briefFromText(text) {
  const start = String(text ?? '').indexOf('{');
  const end = String(text ?? '').lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(String(text).slice(start, end + 1));
    return obj && typeof obj.summary === 'string' && obj.safetyTrend ? obj : null;
  } catch {
    return null;
  }
}

const SHORTER =
  'Call save_brief again with a SHORTER brief: summary under 90 words, at most 5 items per list, each under 25 words.';

function urlsIn(value) {
  return [...JSON.stringify(value).matchAll(/https?:\/\/[^\s"'<>)\]]+/g)].map((m) => m[0].replace(/[.,]+$/, ''));
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const system = readFileSync(join(here, 'prompt.md'), 'utf8');
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: `Neighborhood: ${HOOD_NAME} (San Francisco). Today is ${new Date().toISOString().slice(0, 10)}. Research it and call save_brief.` },
  ];
  const seenUrls = new Set();

  for (let step = 1; step <= MAX_STEPS; step++) {
    const { message: msg, finish } = await chat(messages);
    messages.push(msg);
    let calls = msg.tool_calls ?? [];
    if (!calls.length) {
      const fromText = briefFromText(msg.content);
      if (!fromText) {
        messages.push({
          role: 'user',
          content: finish === 'length' ? `Your reply was cut off. ${SHORTER}` : 'Use the tools, then finish by calling save_brief with the JSON brief.',
        });
        continue;
      }
      calls = [{ id: 'text-brief', function: { name: 'save_brief', arguments: JSON.stringify(fromText) } }];
    }
    for (const call of calls) {
      const name = call.function?.name;
      let args = null;
      try {
        args = JSON.parse(call.function?.arguments || '{}');
      } catch {
        args = null; // invalid or cut-off JSON
      }
      if (name === 'save_brief' && (!args || typeof args.summary !== 'string' || !args.safetyTrend)) {
        if (call.id !== 'text-brief') messages.push({ role: 'tool', tool_call_id: call.id, content: `Invalid or incomplete brief (was it cut off?). ${SHORTER}` });
        continue;
      }
      args ??= {};
      if (name === 'save_brief') {
        // Keep only sources the agent actually saw, so the brief can't cite invented URLs.
        const cited = urlsIn(args);
        const unseen = cited.filter((u) => !seenUrls.has(u));
        const brief = {
          hoodId: HOOD_ID,
          name: HOOD_NAME,
          generatedAt: new Date().toISOString(),
          ...args,
          sources: (args.sources ?? []).filter((s) => seenUrls.has(s.url)),
          receipt: { model: MODEL, gateway: GATEWAY, minPrivacy: process.env.TR_MIN_PRIVACY ?? 'no_store', steps: step, droppedUnseenUrls: unseen.length },
        };
        writeFileSync(join(OUT_DIR, 'brief.json'), JSON.stringify(brief, null, 2));
        log(`saved brief for ${HOOD_ID} after ${step} steps (${brief.sources.length} sources, ${unseen.length} unseen URLs dropped)`);
        return;
      }
      let result;
      try {
        const fn = TOOLS[name];
        if (!fn) throw new Error(`Unknown tool ${name}`);
        log(`tool ${name} ${JSON.stringify(args).slice(0, 120)}`);
        result = await fn(args);
        for (const u of urlsIn(result)) seenUrls.add(u);
      } catch (e) {
        result = { error: String(e?.message ?? e).slice(0, 400) };
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: clip(JSON.stringify(result)) });
    }
  }
  throw new Error(`No brief after ${MAX_STEPS} steps`);
}

main().catch((e) => {
  console.error('agent failed:', e?.message ?? e);
  process.exit(1);
});
