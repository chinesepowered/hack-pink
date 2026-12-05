<p align="center"><img src="docs/icon.png" width="120" alt="Poo Peng the pink pygmy hippo"></p>

# Poo Peng 🦛💩

**Know the vibe before you move.** Poo Peng is a pink, very round pygmy hippo who sizes up every San Francisco neighborhood for people moving here: official crime stats, a **Poop Factor** built from real 311 reports plus neighbor ratings, what locals say, and a private AI vibe match.

<p align="center">
  <img src="docs/home-crime.png" width="200" alt="Crime map">
  <img src="docs/home-poop.png" width="200" alt="Poop Factor map">
  <img src="docs/hood-mission.png" width="200" alt="Mission receipts">
  <img src="docs/verified-private.png" width="200" alt="Verified private">
</p>

## What it does

| | |
|---|---|
| 🚨 **Crime map** | All 41 official SF neighborhoods, colored by SFPD incident reports from the last 90 days. Scores compare each neighborhood with the city median **per resident and per km²**, so big neighborhoods aren't punished for being big. Violent, property, drugs, disorder, car break-ins, night share, and the trend vs last year. |
| 💩 **Poop Factor** | Every *human waste* and *needle* report from SF 311, plus anonymous neighbor ratings ("would you recommend it, sketch- and poop-wise?"). The Tenderloin is ~27× the city median. |
| 🧾 **Receipts** | Every score links to its evidence: the official numbers, live Reddit threads, top Google Maps spots inside the neighborhood's real boundary, and recent news, with an AI take that cites the numbers. |
| 💖 **Vibe match** | Tell Poo Peng how you live (safe walks home at night, food, nightlife, where you work…). A deterministic score from the official data ranks every neighborhood; the AI picks and explains your top 3. Nothing you type is stored on our server. |
| 🛡️ **Verified private** | The app re-checks the AI gateway's hardware attestation live and shows every check. |

## Why private inference? (TrustedRouter)

In a safety app, the prompts are the dangerous part. People tell Poo Peng *where they'll sleep at night* ("woman moving alone, I walk home from 16th St BART at midnight"), and neighbors report *what they saw on their own block*. If that text leaks, the app creates the danger it's meant to prevent.

- **Proof, not promises.** All AI calls go through [TrustedRouter](https://trustedrouter.com)'s attested gateway. `GET /api/trust` verifies it live: a fresh nonce, the JWT signature from Google Confidential Computing, our TLS certificate fingerprint bound inside the token (the encrypted connection ends inside the enclave), Intel TDX + Confidential Space, debugging disabled since boot, secure boot, and the running image digest matched against TrustedRouter's published, accepted release digests.
- **Fails closed.** Every request carries `provider.min_privacy: "no_store"`; if no no-store route is available, the call fails instead of downgrading.
- **Typed decisions.** Review screening and the vibe-match pick use TrustedRouter's Decide API (verified probabilities), on the same private route.
- **Public vs private stays separate.** Web lookups only ever use public neighborhood names, never user text.
- **Minimize anyway.** Raw tips are scrubbed (regex for addresses, units, plates, phones, emails; then the model for names) before anything is stored. Notes that profile people are held. Ask Poo Peng input is never written to storage. No accounts, no GPS.
- **Honest limit.** `qwen/qwen4-max`'s best route is *No-store*, not confidential compute: the gateway is verified, but the model host still processes text in memory. The in-app receipts say exactly which route served each answer.

## Live web data (context.dev)

[context.dev](https://context.dev) powers the "what locals say / what's good here / what's happening" layer:

- **Reddit search parser** — r/AskSF and r/sanfrancisco threads about each neighborhood (ranked for relevance: mentions + "live / moving / safe").
- **Google Maps parser** — top-rated restaurants, bars and cafés, **filtered to the neighborhood's actual polygon** with point-in-polygon tests. Also feeds the vibe match's food and nightlife scores.
- **News search** — recent safety-related coverage, deduplicated and limited to the last year.
- Results are cached in TiDB; requests go through a 2-at-a-time limiter with `Retry-After`-aware retries (free-plan concurrency).

## Data & method

- **Crime:** SFPD Incident Reports 2018–present ([DataSF wg3w-h783](https://data.sfgov.org/d/wg3w-h783)), initial reports only, distinct incidents. Weighted index: violent ×3, property ×1, drugs ×1, disorder ×0.5.
- **Poop Factor:** SF 311 Cases ([DataSF vw6y-z8j6](https://data.sfgov.org/d/vw6y-z8j6)), Street & Sidewalk Cleaning → `human_waste_or_urine` + 2 × `needles_less_than_20`. Encampment reports are deliberately **not** scored.
- **Normalization:** ratio = √(per-km² ratio × per-resident ratio) vs the city median (population floor 5,000 so parks don't explode). Grades: A < 0.45×, B < 0.85×, C < 1.6×, D < 3.2×, F ≥ 3.2×.
- **Shapes & population:** DataSF Analysis Neighborhoods (j2bu-swwd) and ACS estimates published by SFDPH (tpyr-dvnc).
- Caveats shown in-app: drug-offense counts also reflect where police focus enforcement; car break-ins are under-reported.

## Architecture

```
Expo app (SDK 58, expo-router, react-native-svg map, Reanimated, Gesture Handler v3)
   │  EXPO_PUBLIC_API_URL
   ▼
Vercel functions (server/api/*.ts)
   ├─ /api/city   DataSF (live) → scores, + community ratings       ─┐
   ├─ /api/hood   context.dev Reddit / Google Maps / News + AI take   │ TiDB Serverless (HTTPS driver):
   ├─ /api/rate   scrub → TrustedRouter screen → anonymous upsert     │   cache, ratings
   ├─ /api/ask    deterministic fit + TrustedRouter Decide + explain ─┘
   └─ /api/trust  TrustedRouter attestation verification
```

The LLM layer is provider-agnostic: `LLM_PROVIDER=trustedrouter` (qwen/qwen4-max, privacy floor, Decide API) or `wandb` during development (decisions emulated, receipts say "dev mode").

## Run it

```bash
# API
cd server && cp .env.example .env   # fill in keys
npm install && npm run dev          # http://localhost:8787

# App
cd app && npm install
echo "EXPO_PUBLIC_API_URL=http://localhost:8787" > .env.local
npx expo start                      # scan the QR code with Expo Go
```

Deploy the API: import the repo in Vercel with **Root Directory = `server`**, add the variables from `server/.env.example`, then set the app's `EXPO_PUBLIC_API_URL` to the deployment URL.

Useful scripts: `npm run build:shapes` (map data), `npm run build:snapshot` (offline stats bundled in the app), `npx tsx scripts/warm.ts` (pre-fetch all neighborhoods).

## Credits

Built for a hackathon with TrustedRouter, context.dev and TiDB. Trailer video generated with Runware **Wan 3.0**; demo narration by ElevenLabs. Poo Peng is an original character.
