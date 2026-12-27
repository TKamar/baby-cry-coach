# Listening Coach (baby-cry-coach)

אפליקציית ווב (PWA) שעוזרת להורים להבין מה התינוק צריך כשהוא בוכה: רעב, עייפות, גרפס, גזים או אי נוחות, ומה לעשות ובאיזה סדר. עברית ואנגלית מלאות, עובדת בטלפון, וכל הנתונים נשארים במכשיר.

A mobile-first web app (PWA) that helps parents work out what a crying baby needs and what to do, in what order. Full Hebrew and English. All data stays on the device.

> כלי הורות ולימוד, לא מכשיר רפואי. / A parenting and learning tool, not a medical device.

## Quick start

Requires Node.js 24 or newer (26 LTS recommended, see `.nvmrc`; with nvm or fnm run `nvm use` / `fnm use`).

```bash
git clone https://github.com/TKamar/baby-cry-coach.git
cd baby-cry-coach
npm install
npm run dev        # http://localhost:5173 (add --host to open it from your phone on the same Wi-Fi)
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm test` | Unit tests (Vitest) |
| `npm run test:watch` | Tests in watch mode |
| `npm run test:e2e` | End-to-end tests (Playwright: Android + iPhone, he + en, with an accessibility scan). First time: `npx playwright install chromium webkit` |
| `npm run lint` | Lint (oxlint) |
| `npm run build` | Type-check and build to `dist/` |
| `npm run lhci` | Lighthouse budgets on the built app (run after `build`) |
| `npm run preview` | Serve the built app locally |
| `npm run lab:assets` | Download the Stage 0 model files (checked by SHA-256) and copy the MediaPipe WASM into `lab/public/mediapipe/` (git-ignored) |
| `npm run lab` | The Stage 0 lab at http://localhost:5174 (see below) |

How we work, the quality gates and the Definition of Done: [docs/PROCESS.md](docs/PROCESS.md).

### Deployment

The app runs on Cloudflare Workers as static files: https://baby-cry-coach.tomer-kamar.workers.dev ([ADR 0003](docs/adr/0003-hosting-cloudflare-workers.md)). Cloudflare builds `main` into production and other branches into preview URLs; [`wrangler.jsonc`](wrangler.jsonc) describes the Worker. Security headers, including a strict Content Security Policy, are in [`public/_headers`](public/_headers). `npm run preview` serves them too, and the e2e tests fail on any CSP violation.

### Stage 0 lab

A separate page that tests whether on-device models (MediaPipe face, hand and body landmarks, and YAMNet for crying) can see the signs parents look for, on real baby videos labelled by hand. It is never part of the app: the build, the PWA, the deployment and the security headers do not include it. Design: [docs/specs/2026-12-24-stage0-sensor-feasibility.md](docs/specs/2026-12-24-stage0-sensor-feasibility.md).

```bash
npm run lab:assets     # once: about 30 MB of model files into lab/public/mediapipe/
npm run lab            # http://localhost:5174 on the computer
npm run lab -- --host  # also on the phone over the same Wi-Fi: speed check only
```

1. **Videos**: open a video, say where it came from, its family code (every video of one baby shares a code; all your own clips are F1) and the baby's age band, and mark 10-second segments (tick "adult in view" when a grown-up's face, body or hands show).
2. **Label**: Labeller A marks each sign present, absent or "can't see" (choose "can't see" when that part of the baby is out of view). Then switch to Labeller B for the second person: they see only a spread of picked segments, never A's labels or any scores, and their labels lock on save.
3. **Run**, then **Report**: outcome per sign (camera, confirm or ask), found rates, timing and agreement. Each family is judged with a cut-off learned only from the other families, so a sign needs at least 3 families with it and 3 without. **Export results** downloads `results.json`.
4. **Speed check**: on the phone, times the models on the first 10 seconds of a video and saves nothing. Labelling needs `crypto.subtle`, which plain HTTP on a phone does not have.

Privacy rules for the lab:
- Videos never leave the computer. The lab keeps only labels and scores, keyed by a SHA-256 fingerprint of each file, in its own browser storage.
- Never commit videos, file names, fingerprints, frames or model files. `results.json` has none of them, and only it and the report go into the repo.
- Ask parents first with the [consent note](docs/stage0/consent-he.md). A family that withdraws: open one of their videos to see its family code, then **Delete** every video with that code on the Videos screen; their labels and scores go with them. When the test is over, export, **Delete all lab data** and delete friends' videos.
- Phone video files (`*.mp4`, `*.mov`, `*.m4v`, `*.3gp`) are git-ignored, as a guard.

## What works today

- **Onboarding**: what the app is, the disclaimer, then an optional baby profile. "Delete all data" brings it back.
- **Identify flow**: red-flag check → body signs the parent sees → sound heard (5 sounds or "not sure") → main and second need, confidence, ordered action steps, tips and "based on".
- **"Did it help?"**: 10 minutes after a result, Home asks what helped. The answers become per-baby weights (`src/engine/personal.ts`, values in `src/content/tuning.json`) that nudge future results.
- **Your week**: a Home card with the baby's week, typical wake window and feeding interval, growth-spurt notices, milestones and a safe-sleep tip (`src/content/weeks.json`).
- **Log**: one-tap fed / fell asleep / woke up / diaper. Feeds the engine with time since feed and time awake.
- **Learn**: how to listen, and one card per sound.
- **Settings**: language, baby name, birth date and due date (corrected age for premature babies), export and delete all data.
- **PWA**: installable to the home screen, works offline.

## Project layout

```
src/
  content/        Bilingual content as JSON (needs, signs + weights, 25 combinations, red flags)
  engine/         Pure TypeScript scoring engine + tests. No I/O.
  sensors/        Pure sign scores from landmarks and sound (Stage 0) + tests. No I/O, no MediaPipe.
  db/             IndexedDB via Dexie (baby profile, log, cry sessions) and log -> engine context
  i18n/           i18next setup and he/en string files (a test checks both have the same keys)
  pages/          Screens: Home, Identify, Log, Learn, Settings
  components/     Shared UI bits
lab/              Stage 0 lab page (never shipped): screens, MediaPipe runner, evaluation and export
public/_headers   Security headers (CSP) for Cloudflare and `vite preview`
wrangler.jsonc    The Cloudflare Worker: static files from dist/, no server code
e2e/              Playwright end-to-end, accessibility and security-header tests
docs/
  PROCESS.md      How we work: flow per feature, Definition of Done, CI gates
  ROADMAP.md      What to build next
  spec/           The product spec and research review (Hebrew, public edition)
  adr/            Architecture decision records
  specs/, plans/  Per-feature specs and implementation plans
  stage0/         Stage 0 consent note, and later the results and report
```

### How the engine decides

See `src/engine/score.ts`. In short:

1. Any red flag → "see a doctor" screen, nothing else.
2. Every need starts at 1, then is adjusted by context: time since the last feed vs. the usual interval for the age, time awake vs. the wake window, a recent feed (burp), growth-spurt age.
3. Each sign multiplies the needs it supports (weights in `src/content/signs.json`).
4. The sound the parent heard multiplies its need by 3.
5. Personal weights from earlier "did it help?" answers multiply each need (between 0.6 and 2, from the last 30 answers).
6. The top two needs pick the action steps from `src/content/combinations.json`; confidence is the gap between them.

Weights and age values are **starting guesses** to tune with real feedback. They live in content files so they can change without touching code.

## Next steps

See [docs/ROADMAP.md](docs/ROADMAP.md). The full product spec is the Claude Doc "אפיון אפליקציית שפת התינוקות".

## Content and rights

All texts are original wording. Course materials were used as a reference only: no slides, tables, logos or trademarks are copied, and the app has no affiliation with any method's owners. Medical content and red flags must be reviewed by a health professional before public release.
