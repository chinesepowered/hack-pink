# Poo Peng research sub-agent (boat.dev)

A standalone sub-agent that does the slow, multi-step research our API can't do in a 60-second function. For each San Francisco neighborhood it spins up its own **boat.dev** sandbox, lets an LLM agent dig through official data and the live web, and writes a cited research brief: *Is it getting safer? What's changing? What do locals wish they'd known?*

> **Status:** standalone by design. It isn't wired into the app or the API and never touches their database, so it can't affect the live product. **It has run end to end on boat.dev:** a real sandbox researched the Mission in 93 s for $0.0004 of machine time and returned [`examples/mission.boat.json`](examples/mission.boat.json) with 11 verified sources. That run used test mode (`--keys-from-env`) with W&B's Qwen 3.8 standing in for qwen4-max, as the receipt says; the production path uses qwen4-max on TrustedRouter with keys behind boat's credentials proxy.

## How it works

```mermaid
flowchart LR
  O["orchestrator.ts<br/>(your laptop / CI)"] -->|"create one sandbox per neighborhood<br/>files + env, paced for start limits"| S["boat.dev sandbox ×41"]
  S -->|runs| A["agent.mjs<br/>tool-using loop"]
  A -->|"qwen4-max · min_privacy=no_store"| TR["🔒 TrustedRouter"]
  A -->|"search · read page · Reddit · news"| CD["🌐 context.dev"]
  A -->|"SFPD + 311: last 90 vs previous 90 days"| DS[("DataSF")]
  A -->|"out/brief.json"| O
  O --> F["research/out/&lt;id&gt;.json"]
```

1. **`src/orchestrator.ts`** (runs on your machine) creates one *small* boat.dev sandbox per neighborhood with the TypeScript SDK. The agent files are passed straight into `create()` (`files`), along with per-sandbox `env` (`HOOD_ID`, `HOOD_NAME`, `DATASF_NAME`), a `ttlSeconds` safety stop, labels and an idempotency key. Starts are paced 6 s apart and `429`s are retried with the same key, so a retry never makes a second sandbox.
2. **`agent/agent.mjs`** (runs inside the sandbox, Node only, no dependencies) is a tool-calling loop on TrustedRouter's OpenAI-compatible API with `qwen/qwen4-max`. Tools:
   - `city_stats`: DataSF counts for this neighborhood, last 90 days vs the previous 90, with the changes (count, %, up/down) computed in code so the model never does arithmetic.
   - `web_search` / `read_page`: context.dev search and page-to-Markdown.
   - `reddit_search`: context.dev Reddit parser over r/AskSF and r/sanfrancisco.
   - `news_search`: context.dev News.
   - `save_brief`: the final, structured answer.
3. The agent may only cite URLs that a tool actually returned. Anything else is dropped before saving and counted in the receipt.
4. The orchestrator streams the agent's log (`runCommand`), reads `out/brief.json` (`readText`), validates it ([`src/schema.ts`](src/schema.ts)), saves it to `research/out/<id>.json`, prints the sandbox cost (`usage`) and always deletes the sandbox.

## Why boat.dev

- **Long, messy work belongs in a sandbox.** A research run takes a minute or more and reads arbitrary web pages, which doesn't fit a serverless request and shouldn't share a process with our API.
- **One isolated machine per neighborhood.** Each sandbox gets its own disk, processes and IP, so 41 agents can run in parallel without stepping on each other. A saved snapshot (`prepare`) makes them start warm.
- **Keys never enter the sandbox.** `credentials` registers the TrustedRouter and context.dev keys as boat **custom APIs** with the **AI credentials proxy** on. Each sandbox only sees a placeholder `TRUSTEDROUTER_KEY` plus `TRUSTEDROUTER_KEY_BASE_URL` (and the same for `CONTEXT_DEV_KEY`), and boat injects the real key on the way out.
- **The privacy boundary stays clean.** The agent only handles public data: a neighborhood name and public web pages. App users' private text (the vibe match, rating tips) never goes through this pipeline. Its LLM calls still go to qwen4-max on TrustedRouter with the same no-store floor; here boat's credentials proxy sits in front of TrustedRouter, which is fine for public research.

## Run it

```bash
cd research && npm install
export BOAT_API_KEY=boat_...

# one time: store keys as boat custom APIs (proxy on), then save a warm template
TRUSTEDROUTER_API_KEY=sk-tr-v1-... CONTEXT_DEV_API_KEY=ctxt_... npm run credentials
npm run prepare-snapshot

# research a few neighborhoods, or all 41
npx tsx src/orchestrator.ts run mission tenderloin glen-park
npx tsx src/orchestrator.ts run --all --concurrency 4
```

Quick test without touching your boat account settings: `--keys-from-env` passes the keys into each sandbox as plain env vars instead of custom APIs (simpler, but the sandbox then holds real keys), and can point the agent at another OpenAI-compatible host:

```bash
RESEARCH_LLM_BASE_URL=https://api.trustedrouter.com/v1 RESEARCH_LLM_KEY=sk-tr-v1-... CONTEXT_DEV_API_KEY=ctxt_... \
npx tsx src/orchestrator.ts run mission --no-snapshot --keys-from-env
```

Behind an HTTPS proxy, run with `NODE_USE_ENV_PROXY=1`; the orchestrator then uses Node's fetch instead of the SDK's direct HTTP/2 connection.

Test the agent loop alone, without boat.dev (point it at any OpenAI-compatible host):

```bash
HOOD_ID=glen-park HOOD_NAME="Glen Park" DATASF_NAME="Glen Park" OUT_DIR=./out/local \
TRUSTEDROUTER_KEY=sk-tr-v1-... CONTEXT_DEV_KEY=ctxt_... node agent/agent.mjs
```

## Output

One brief per neighborhood ([`src/schema.ts`](src/schema.ts)): `summary`, `safetyTrend` (direction + evidence + sources), `whatsChanging` (dated items), `livingTips`, `bestFor`, `watchOutFor`, verified `sources`, and a `receipt` (model, gateway, privacy floor, steps, dropped URLs).

Excerpt from [`examples/mission.boat.json`](examples/mission.boat.json), produced in a boat.dev sandbox (test mode, stand-in model):

> *Safety trend: steady.* DataSF last 90 days vs the prior 90: drug offenses 591 vs 582 (+2%), larceny 351 vs 374 (−6%), assault 219 vs 234 (−6%); human-waste reports up 7% (2,637 vs 2,463)…
>
> *What's changing:* a $12.25M city plan adds nighttime patrols, lighting and ambassadors near the BART plazas; the 152-unit 321 Florida project breaks ground…

An earlier local run (no sandbox) is in [`examples/glen-park.json`](examples/glen-park.json).
