<p align="center"><img src="docs/icon.png" width="140" alt="Poo Peng, an original pink pygmy hippo"></p>

<h1 align="center">Poo Peng 🦛💩</h1>
<p align="center"><b>Know the vibe before you move.</b><br/>An honest, private, very pink vibe check for every San Francisco neighborhood.</p>

<p align="center">
  <a href="docs/media/poopeng_trailer.mp4"><img src="docs/media/trailer-poster.jpg" width="720" alt="Watch the Poo Peng trailer"></a>
</p>

<p align="center">
  <a href="https://poopeng.vercel.app"><b>🌐 Live app: poopeng.vercel.app</b></a> ·
  <a href="docs/media/poopeng_trailer.mp4">▶️ 25-second trailer</a> ·
  <a href="https://www.youtube.com/watch?v=6k2tgmQsaag">▶️ 2-minute demo (YouTube)</a> ·
  <a href="#run-it">Run it</a>
</p>

<p align="center">
  <img src="docs/home-crime.png" width="190" alt="Crime map">
  <img src="docs/home-poop.png" width="190" alt="Poop Factor map">
  <img src="docs/hood-mission.png" width="190" alt="Mission receipts">
  <img src="docs/vibe-match.png" width="190" alt="Private vibe match">
  <img src="docs/verified-private.png" width="190" alt="Verified private">
</p>

**Poo Peng** is a pink pygmy-hippo sidekick that tells people moving to San Francisco what every neighborhood is really like. It turns official SFPD crime reports and SF 311 human-waste and needle reports into an honest, per-resident score for all 41 neighborhoods, then backs every score with live receipts: what locals say on Reddit, the best spots on Google Maps, and fresh local news. A private AI vibe match ranks neighborhoods for how *you* live. Because people tell it where they'll sleep at night, every AI call runs through TrustedRouter's hardware-attested gateway, which the app verifies live.

---

## The problem

Everyone moving to San Francisco asks the same thing: **which blocks are actually safe?** It's a 12-month-lease decision made from a distance, and today the answers are:

- 🗺️ **Buried.** Crime data sits in city dashboards; sidewalk conditions sit in a separate 311 portal. Nobody turns either into "should I live here?"
- 🧵 **Scattered.** The real talk is in years-old Reddit threads and friends-of-friends.
- 🚫 **Untrustworthy.** Earlier "sketchy area" apps such as SketchFactor and GhettoTracker were accused of profiling people instead of reporting facts, and shut down.
- 🔓 **Not private.** "Woman moving alone, works in SoMa, walks home from 16th St BART at midnight" is exactly what you'd tell an AI, and exactly what you'd never want leaked.

## Our solution

| | |
|---|---|
| 🚨 **Crime, from official data** | 90 days of SFPD incident reports for all 41 neighborhoods, compared with the city median **per resident and per km²** so big neighborhoods aren't punished for being big. Violent vs property vs drugs, car break-ins, night share, trend vs last year. |
| 💩 **The Poop Factor** | Funny name, serious data: every *human waste* and *needle* report from SF 311 (13,734 and 714 in 90 days), plus anonymous neighbor ratings. The Tenderloin runs about 27× the city median. |
| 🧾 **Receipts everywhere** | Every score links to evidence, pulled live with **context.dev**: Reddit threads, top-rated spots *inside the real boundary*, and local news, plus an AI take that cites the numbers. |
| 💖 **Private vibe match** | Pick what matters (safe walks home, food, transit, near work…). A deterministic score from official data ranks every neighborhood; the AI explains your top 3. Your answers are never written to our database. |
| 🛡️ **Verified private AI** | All AI runs on **TrustedRouter** (`qwen/qwen4-max`) with a fail-closed no-store floor, and the app re-checks the gateway's hardware attestation live. |
| ⚖️ **Fair by design** | Rate *what happens*, not who lives there. Tips are scrubbed of names, addresses and plates, and screened for profiling before saving. Encampment reports are deliberately not scored. |

## Sponsors at a glance

| Sponsor | What it powers in Poo Peng | Features we used |
|---|---|---|
| 🔒 **[TrustedRouter](https://trustedrouter.com)** | Every AI call: neighborhood takes, private tip cleaning and screening, the vibe match | `qwen/qwen4-max` · attested gateway · `provider.min_privacy: "no_store"` (fails closed) · **Decide API** · live attestation verification (`/attestation` + Google signature + published release digests) · per-answer privacy receipts |
| 🌐 **[context.dev](https://context.dev)** | The "receipts" layer for all 41 neighborhoods, plus the food and nightlife signals in the vibe match | **Reddit search parser** · **Google Maps parser** · **News search** · concurrency-aware client with `Retry-After` |
| 🎬 **[Runware](https://runware.ai)** | The 25-second trailer | **Wan 3.0** (`alibaba:wan@3.0`) text-to-video and reference-image video, 1080p, native audio |
| 🚤 **[boat.dev](https://boat.dev)** | A research sub-agent that writes a cited brief for each neighborhood (standalone, kept out of the live app) | TypeScript SDK: one sandbox per neighborhood created with files + env, `runCommand`, `readText`, `usage`, delete · saved-snapshot template · **custom APIs + AI credentials proxy** so keys never enter sandboxes |

Also built with: Expo SDK 58 · Vercel Functions · TiDB Cloud Serverless · DataSF open data · ElevenLabs (demo narration).

---

## 🔒 TrustedRouter: private AI you can verify

**Why private inference? In a safety app, the prompts are the dangerous part.** People tell Poo Peng where they'll sleep at night, and neighbors report what they saw on their own block. If those prompts leak, the app creates the danger it's meant to prevent.

**What goes through TrustedRouter**

| Feature | What the AI sees | What we store |
|---|---|---|
| Ask Poo Peng (vibe match) | Your priorities, where you work, free-text notes | **Nothing.** Results live only on your phone |
| Rating tips | The tip after a deterministic first scrub (addresses, units, plates, phones, emails) | Only the cleaned tip, neighborhood, 1–5 score and a salted device hash |
| Poo Peng's take | Public stats and public Reddit/Maps headlines | The generated take (public content) |

**How we use it**
- **Live:** [poopeng.vercel.app](https://poopeng.vercel.app) runs every AI call on TrustedRouter.
- **One OpenAI-compatible base URL** (`https://api.trustedrouter.com/v1`), model `qwen/qwen4-max`, thinking off for snappy answers.
- **Fails closed:** every request carries `provider.min_privacy: "no_store"`. If no no-store route is available, the call fails instead of quietly downgrading to a provider that logs.
- **Decide API for typed decisions:** tip screening asks two boolean questions (*does it profile people?*, *is it spam?*) and acts on the returned probabilities. The vibe match asks a `choice` question over a data-ranked shortlist. No parsing prose.
- **Receipts in the UI:** every AI answer shows which route served it (model, gateway, privacy floor, stored or not).

**Don't trust us. Check.** `GET /api/trust` (the in-app *Verified private* screen) verifies the gateway live on every visit:
1. A fresh random nonce is sent to `api.trustedrouter.com/attestation`, and our nonce comes back inside the signed token.
2. The JWT signature checks out against Google Confidential Computing's published keys (issuer, audience, expiry).
3. **Our own TLS certificate fingerprint is bound inside the token**, so the encrypted connection we're using ends inside the enclave.
4. Hardware claims: Intel TDX on Confidential Space, debugging disabled since boot, secure boot on.
5. The running container's image digest matches TrustedRouter's **published, open-source release** (`gcp-release.json`).

**Why not OpenRouter or calling a provider directly?** Those give you a privacy *policy*. TrustedRouter gives you a *hash you can check*, a floor that fails closed, and chat plus decisions on one key.

**Honest limits.** `qwen4-max`'s best route is *No-store*, not confidential compute: the gateway is attested, but the model host still processes text in memory. So we minimize anyway: regex scrubbing before any model call, no accounts, no GPS, and web search never sees user text.

Code: [`server/lib/llm.ts`](server/lib/llm.ts) · [`server/lib/trust.ts`](server/lib/trust.ts) · [`server/lib/features.ts`](server/lib/features.ts)

## 🌐 context.dev: live receipts for every neighborhood

Official numbers say *how much*; context.dev tells you *what it's like*.

- **Reddit search parser:** searches r/AskSF and r/sanfrancisco using the names locals actually use ("Bayview", "West Portal", "FiDi"), then ranks threads that mention the neighborhood or living, moving and safety ("Moving to SF, should we live in the Mission?").
- **Google Maps parser:** top-rated restaurants, bars and cafés, **filtered to each neighborhood's official polygon** with point-in-polygon tests, so "Good stuff here" really is *here* (La Taqueria and Tartine for the Mission). The same data feeds the vibe match's **food** and **nightlife** scores.
- **News search:** newest local safety coverage, deduplicated and capped at 12 months, such as the city's new $12M safety plan near the Mission.
- **Built for real limits:** a 2-at-a-time request queue with `Retry-After`-aware retries for the free plan, no caching of partial failures, 12–24h caching in TiDB, and all 41 neighborhoods pre-warmed for about 4 credits each.

Code: [`server/lib/contextdev.ts`](server/lib/contextdev.ts) · [`server/lib/features.ts`](server/lib/features.ts)

## 🎬 Runware: the trailer, made entirely with Wan 3.0

- **Five shots, one model:** every frame of the [trailer](docs/media/poopeng_trailer.mp4) is `alibaba:wan@3.0` at 1920×1080 with **native audio** (cable-car bells, a big comedic sniff, happy taco crunching).
- **One consistent character:** shot 1 is text-to-video; a frame of the hippo from it becomes the **reference image** for shots 2–5, so the same pink hippo arrives in SF, sniffs a sketchy sidewalk, studies a holographic map, eats a taco in the Mission and winks at the Golden Gate.
- **Pipeline:** async `videoInference` + `getResponse` polling; ffmpeg crossfades, captions and an end card. About $1 per 5-second shot.

Code: [`media/scripts/wan.mjs`](media/scripts/wan.mjs) · [`media/scripts/trailer.sh`](media/scripts/trailer.sh)

## 🚤 boat.dev: a research sub-agent (standalone)

Our API answers in seconds; some questions need minutes. *Is this neighborhood getting safer? What's changing next year? What do locals wish they'd known?* For those, [`research/`](research/) runs **one boat.dev sandbox per neighborhood**, each with an LLM agent that digs through official data and the live web and writes a **cited research brief**.

- **Sub-agent:** [`research/agent/agent.mjs`](research/agent/agent.mjs) is a dependency-free, tool-calling loop on **qwen4-max via TrustedRouter** (`min_privacy: "no_store"`). Its tools: DataSF stats (last 90 days vs the 90 before), context.dev search, page reading, Reddit and news, and `save_brief`. It may only cite URLs a tool actually returned; anything else is dropped.
- **Orchestrator:** [`research/src/orchestrator.ts`](research/src/orchestrator.ts), written with `@boatdev/sdk`, creates a small sandbox per neighborhood (agent files and env passed into `create()`, a TTL safety stop, starts paced under plan limits, 429-safe idempotency keys). It streams logs with `runCommand`, collects `brief.json` with `readText`, validates it, records the sandbox cost and deletes the sandbox.
- **Keys stay out of sandboxes:** the TrustedRouter and context.dev keys are boat **custom APIs** behind boat's **AI credentials proxy**; a sandbox only sees placeholders and proxy base URLs.
- **Privacy boundary:** the agent only handles public data (a neighborhood name and public pages). User text from the app never goes through it.
- **Ran for real on boat.dev:** a small sandbox researched the Mission in 93 seconds for **$0.0004** of machine time and returned a brief with 11 verified sources ([`mission.boat.json`](research/examples/mission.boat.json)): the $12.25M BART-plaza safety plan, the 152-unit 321 Florida project, and 90-day DataSF changes. That run used test mode with a stand-in model (shown in its receipt); production runs use qwen4-max on TrustedRouter.
- **Status:** kept standalone on purpose so it can't affect the live product (no app or API changes, no database writes). Details in [`research/README.md`](research/README.md).

---

## Architecture

```mermaid
flowchart LR
  subgraph APP["📱 Expo app — iOS · Android · web"]
    M["Pink SVG map<br/>Crime · Poop · For me"]
    H["Neighborhood receipts"]
    R["Anonymous 💩 rating"]
    A["Private vibe match"]
    V["Verified private"]
  end

  subgraph API["▲ Vercel Functions"]
    C["/api/city"]
    HD["/api/hood"]
    RT["/api/rate"]
    AK["/api/ask"]
    T["/api/trust"]
  end

  DS[("DataSF<br/>SFPD incidents · 311 cases")]
  CD["🌐 context.dev<br/>Reddit · Google Maps · News"]
  TR["🔒 TrustedRouter<br/>qwen4-max · no-store floor<br/>chat + Decide API"]
  GC["Google Confidential Computing<br/>attestation keys + TR releases"]
  DB[("TiDB Serverless<br/>cache · anonymous ratings")]

  M --> C --> DS
  H --> HD --> CD
  HD --> TR
  R --> RT --> TR
  A --> AK --> TR
  V --> T --> GC
  C --> DB
  HD --> DB
  RT --> DB
```

- **App:** Expo SDK 58 + expo-router; the map is hand-built from DataSF's official neighborhood polygons with `react-native-svg`, Reanimated and Gesture Handler v3 (pinch, pan and tap with exact point-in-polygon hit testing). A bundled data snapshot keeps it usable offline.
- **API:** Vercel Functions in TypeScript. The same deployment also serves the web build (`server/public`), so one link works on any phone.
- **Storage:** TiDB Cloud Serverless over its HTTPS driver: `cache` (city stats, context.dev lookups, AI takes) and `ratings` (anonymous, one per device per neighborhood).
- **Outside the request path:** the boat.dev research sub-agent in [`research/`](research/) is a separate, standalone job; nothing in the diagram depends on it.

## Data & method

- **Crime:** SFPD Incident Reports ([DataSF wg3w-h783](https://data.sfgov.org/d/wg3w-h783)), initial reports only, distinct incidents, last 90 days. Weighted index: violent ×3, property ×1, drugs ×1, disorder ×0.5.
- **Poop Factor:** SF 311 Cases ([DataSF vw6y-z8j6](https://data.sfgov.org/d/vw6y-z8j6)), Street & Sidewalk Cleaning → `human_waste_or_urine` + 2 × `needles_less_than_20`, blended with neighbor ratings once a neighborhood has 3+.
- **Normalization:** ratio = √(per-km² ratio × per-resident ratio) vs the city median, with a population floor of 5,000 so parks don't explode. Grades: A < 0.45×, B < 0.85×, C < 1.6×, D < 3.2×, F ≥ 3.2×.
- **Shapes & population:** DataSF Analysis Neighborhoods (j2bu-swwd) and ACS estimates published by SFDPH (tpyr-dvnc).
- **Caveats shown in the app:** drug-offense counts also reflect where police focus enforcement; car break-ins are under-reported.

## Run it

```bash
# API (http://localhost:8787 — also serves the web build)
cd server && cp .env.example .env    # TiDB, context.dev, TrustedRouter keys
pnpm install && pnpm dev

# App
cd app && npm install
echo "EXPO_PUBLIC_API_URL=http://localhost:8787" > .env.local
npx expo start                       # scan the QR code with Expo Go
```

**Live:** [poopeng.vercel.app](https://poopeng.vercel.app) (web app + API from one Vercel deployment).

**Deploy:** import the repo in Vercel with **Root Directory = `server`** and the variables from [`server/.env.example`](server/.env.example) (`LLM_PROVIDER=trustedrouter`, `LLM_MODEL=qwen/qwen4-max`). Point the app's `EXPO_PUBLIC_API_URL` at the deployment, and rebuild the bundled web app with `npm run export:web` in `app/`.

Scripts (in `server/`): `pnpm build:shapes` (map data) · `pnpm build:snapshot` (offline stats) · `pnpm tsx scripts/warm.ts` (pre-fetch all neighborhoods) · `media/scripts/*` (trailer and demo pipeline).

---

<p align="center">Poo Peng is an original character. Data: DataSF (SFPD, SF 311, ACS). Made with 💖 in San Francisco.</p>
