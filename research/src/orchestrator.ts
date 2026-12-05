/**
 * Poo Peng research sub-agent orchestrator (standalone — not wired into the app or the API).
 *
 * One boat.dev sandbox per neighborhood. Each sandbox runs agent/agent.mjs: a small tool-using agent whose
 * brain is qwen/qwen4-max on TrustedRouter, with context.dev (search, page reading, Reddit, news) and DataSF
 * as tools. The orchestrator collects each sandbox's brief.json into research/out/<id>.json.
 *
 *   npx tsx src/orchestrator.ts credentials           # one time: register keys as boat custom APIs, proxy on
 *   npx tsx src/orchestrator.ts prepare               # optional: save a snapshot so sandboxes start warmer
 *   npx tsx src/orchestrator.ts run mission tenderloin
 *   npx tsx src/orchestrator.ts run --all --concurrency 4
 *
 * Env: BOAT_API_KEY (boat_…), and for `credentials` only: TRUSTEDROUTER_API_KEY, CONTEXT_DEV_API_KEY.
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BoatApi, Configuration, ResponseError, readText, runCommand, waitUntilReady } from '@boatdev/sdk';
import { HOODS, type Hood } from './hoods.js';
import { validateBrief } from './schema.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');
const OUT = join(ROOT, 'out');
const SNAPSHOT = process.env.RESEARCH_SNAPSHOT ?? 'poopeng-research-v1';
const MODEL = process.env.RESEARCH_MODEL ?? 'qwen/qwen4-max';
const START_GAP_MS = Number(process.env.START_GAP_MS ?? 6000); // stays under the $20 plan's 12 starts/minute
const REMOTE_DIR = 'poopeng'; // relative to /home/user in the sandbox

const boat = new BoatApi(
  new Configuration({
    basePath: process.env.BOAT_API_BASE ?? 'https://boat.dev/api/v1',
    accessToken: process.env.BOAT_API_KEY ?? '',
    // The SDK's default fetch opens HTTP/2 connections directly. Behind an HTTP(S) proxy, use Node's fetch
    // (HTTP/1.1 through the proxy; run with NODE_USE_ENV_PROXY=1) instead.
    ...(process.env.HTTPS_PROXY || process.env.https_proxy ? { fetchApi: globalThis.fetch } : {}),
  }),
);

/**
 * --keys-from-env (testing only): pass the LLM + context.dev keys into each sandbox as plain env vars instead of
 * boat custom APIs behind the credentials proxy. Simpler (no account settings change) but the sandbox then holds
 * real keys, so the default stays the proxy. Also lets a test point the agent at another OpenAI-compatible host.
 */
let KEYS_FROM_ENV = false;
function testKeysEnv(): Record<string, string> {
  if (!KEYS_FROM_ENV) return {};
  const base = process.env.RESEARCH_LLM_BASE_URL ?? 'https://api.trustedrouter.com/v1';
  const key = process.env.RESEARCH_LLM_KEY ?? process.env.TRUSTEDROUTER_API_KEY;
  const cd = process.env.CONTEXT_DEV_API_KEY;
  if (!key || !cd) throw new Error('--keys-from-env needs RESEARCH_LLM_KEY (or TRUSTEDROUTER_API_KEY) and CONTEXT_DEV_API_KEY');
  return {
    TRUSTEDROUTER_KEY_BASE_URL: base,
    TRUSTEDROUTER_KEY: key,
    CONTEXT_DEV_KEY: cd,
    LLM_GATEWAY: base.includes('trustedrouter.com') ? 'TrustedRouter' : new URL(base).host,
    ...(process.env.RESEARCH_EXTRA_BODY ? { EXTRA_BODY: process.env.RESEARCH_EXTRA_BODY } : {}),
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (id: string, ...a: unknown[]) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${id.padEnd(28)}`, ...a);

/** The agent bundle, shipped as plain files at sandbox creation (no npm install needed: Node is preinstalled). */
const AGENT_FILES = ['agent.mjs', 'prompt.md'].map((f) => ({
  path: `${REMOTE_DIR}/agent/${f}`,
  content: readFileSync(join(ROOT, 'agent', f), 'utf8'),
}));

async function status(e: unknown) {
  if (e instanceof ResponseError) {
    const body = await e.response.json().catch(() => ({}));
    return { status: e.response.status, code: (body as any)?.code as string | undefined };
  }
  return { status: 0, code: undefined };
}

/** Starts count against plan limits: retry 429s with the same idempotency key so a retry never makes a second sandbox. */
async function createSandbox(hood: Hood, useSnapshot: boolean) {
  const idempotencyKey = randomUUID();
  for (let attempt = 0; ; attempt++) {
    try {
      const created = await boat.create({
        idempotencyKey,
        type: 'small',
        ttlSeconds: 1800, // auto-stop if this script dies before cleanup
        name: `poopeng-research-${hood.id}`,
        labels: { app: 'poopeng', job: 'research', hood: hood.id },
        ...(useSnapshot ? { from: SNAPSHOT } : {}),
        files: AGENT_FILES,
        env: {
          HOOD_ID: hood.id,
          HOOD_NAME: hood.search,
          DATASF_NAME: hood.datasf,
          RESEARCH_MODEL: MODEL,
          TR_MIN_PRIVACY: 'no_store',
          LLM_GATEWAY: 'TrustedRouter (key injected by the boat.dev credentials proxy)',
          OUT_DIR: `/home/user/${REMOTE_DIR}/out`,
          ...testKeysEnv(),
        },
      });
      return created.sandbox.id;
    } catch (e) {
      const s = await status(e);
      if (s.status === 429 && attempt < 6) {
        log(hood.id, `start limit hit (${s.code ?? '429'}), retrying`);
        await sleep(10_000);
        continue;
      }
      if (useSnapshot && s.status === 404) return createSandbox(hood, false); // no saved snapshot yet
      throw e;
    }
  }
}

/** Sandbox machine-time cost so far (works after a stop too). */
const sandboxDollars = (sandboxId: string) =>
  boat
    .usage({ sandboxId })
    .then((u) => u.dollars)
    .catch(() => 0);

async function researchOne(hood: Hood, useSnapshot: boolean) {
  const t0 = Date.now();
  const sandboxId = await createSandbox(hood, useSnapshot);
  log(hood.id, `sandbox ${sandboxId}`);
  try {
    await waitUntilReady(boat, sandboxId);
    let exitCode: number | undefined;
    for await (const frame of runCommand(boat, sandboxId, 'node agent/agent.mjs', { cwd: REMOTE_DIR })) {
      if (frame.type === 'stdout' || frame.type === 'stderr') {
        for (const line of String(frame.data).split('\n').filter(Boolean)) log(hood.id, line);
      }
      if (frame.type === 'exit') exitCode = frame.exitCode ?? undefined;
      if (frame.type === 'error') throw new Error(String(frame.message));
    }
    if (exitCode !== 0) throw new Error(`agent exited with ${exitCode}`);

    const raw = JSON.parse(await readText(boat, sandboxId, `${REMOTE_DIR}/out/brief.json`));
    const v = validateBrief(raw, hood.id);
    if (!v.ok) throw new Error(`invalid brief: ${v.errors.join('; ')}`);
    writeFileSync(join(OUT, `${hood.id}.json`), JSON.stringify(v.brief, null, 2));

    const dollars = await sandboxDollars(sandboxId);
    log(hood.id, `✓ ${v.brief.sources.length} sources · trend ${v.brief.safetyTrend.direction} · ${Math.round((Date.now() - t0) / 1000)}s · $${dollars.toFixed(4)} sandbox`);
    return { id: hood.id, ok: true as const, dollars };
  } catch (e: any) {
    const dollars = await sandboxDollars(sandboxId);
    log(hood.id, `✗ ${e?.message ?? e} · $${dollars.toFixed(4)} sandbox`);
    return { id: hood.id, ok: false as const, error: String(e?.message ?? e), dollars };
  } finally {
    await boat.deleteSandbox({ sandboxId, xAsciiConfirmDelete: sandboxId }).catch(() => {});
  }
}

/** One time: keys live in boat's credential profile, never in sandboxes (the AI credentials proxy injects them). */
async function credentials() {
  const tr = process.env.TRUSTEDROUTER_API_KEY;
  const cd = process.env.CONTEXT_DEV_API_KEY;
  if (!tr || !cd) throw new Error('Set TRUSTEDROUTER_API_KEY and CONTEXT_DEV_API_KEY');
  await boat.setCredentialProfileCustomApi({ profile: 'default', name: 'TRUSTEDROUTER_KEY', value: tr, baseUrl: 'https://api.trustedrouter.com/v1' });
  await boat.setCredentialProfileCustomApi({ profile: 'default', name: 'CONTEXT_DEV_KEY', value: cd, baseUrl: 'https://api.context.dev/v1' });
  await boat.updateAiProxy({ enabled: true });
  console.log('custom APIs TRUSTEDROUTER_KEY and CONTEXT_DEV_KEY registered; AI credentials proxy on');
}

/** Optional: a saved snapshot with the agent preinstalled and checked, used as the template for every run. */
async function prepare() {
  const created = await boat.create({ type: 'small', ttlSeconds: 1200, name: 'poopeng-research-template', files: AGENT_FILES });
  const sandboxId = created.sandbox.id;
  await waitUntilReady(boat, sandboxId);
  for await (const frame of runCommand(boat, sandboxId, 'node --version && node --check agent/agent.mjs && echo agent-ok', { cwd: REMOTE_DIR })) {
    if (frame.type === 'stdout' || frame.type === 'stderr') process.stdout.write(String(frame.data));
  }
  await boat.stop({ sandboxId }); // a saved snapshot copies the newest snapshot: stop first so it has everything
  await boat.saveSavedSnapshot({ sandboxId, name: SNAPSHOT });
  console.log(`saved snapshot ${SNAPSHOT} from ${sandboxId}`);
}

async function run(args: string[]) {
  const all = args.includes('--all');
  const ci = args.indexOf('--concurrency');
  const concurrency = ci >= 0 ? Math.max(1, Number(args[ci + 1])) : 3;
  const ids = args.filter((a, i) => !a.startsWith('--') && !(ci >= 0 && i === ci + 1));
  const hoods = all ? HOODS : HOODS.filter((h) => ids.includes(h.id));
  if (!hoods.length) throw new Error(`Pick neighborhoods (${HOODS.slice(0, 3).map((h) => h.id).join(', ')}, …) or --all`);
  mkdirSync(OUT, { recursive: true });
  const useSnapshot = !args.includes('--no-snapshot');
  KEYS_FROM_ENV = args.includes('--keys-from-env');

  const queue = [...hoods];
  const results: Awaited<ReturnType<typeof researchOne>>[] = [];
  let lastStart = 0;
  const worker = async () => {
    for (let hood = queue.shift(); hood; hood = queue.shift()) {
      const wait = lastStart + START_GAP_MS - Date.now();
      lastStart = Date.now() + Math.max(0, wait);
      if (wait > 0) await sleep(wait);
      results.push(await researchOne(hood, useSnapshot));
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, hoods.length) }, worker));

  const ok = results.filter((r) => r.ok);
  const dollars = results.reduce((s, r) => s + r.dollars, 0);
  console.log(`\n${ok.length}/${results.length} briefs in ${OUT} · sandbox time $${dollars.toFixed(4)}`);
  for (const r of results) if (!r.ok) console.log(`  failed ${r.id}: ${r.error}`);
  process.exitCode = ok.length === results.length ? 0 : 1;
}

const [cmd, ...rest] = process.argv.slice(2);
if (!process.env.BOAT_API_KEY) throw new Error('Set BOAT_API_KEY (boat_…)');
if (cmd === 'credentials') await credentials();
else if (cmd === 'prepare') await prepare();
else if (cmd === 'run') await run(rest);
else console.log('usage: orchestrator.ts credentials | prepare | run <hood-id…> [--all] [--concurrency N] [--no-snapshot] [--keys-from-env]');
