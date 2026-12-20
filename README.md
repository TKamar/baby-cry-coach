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

How we work, the quality gates and the Definition of Done: [docs/PROCESS.md](docs/PROCESS.md).

### Deployment

Cloudflare Pages builds every pull request into a preview URL and deploys `main` to production ([ADR 0002](docs/adr/0002-hosting-cloudflare-pages.md)). Security headers, including a strict Content Security Policy, are in [`public/_headers`](public/_headers). `npm run preview` serves them too, and the e2e tests fail on any CSP violation.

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
  db/             IndexedDB via Dexie (baby profile, log, cry sessions) and log -> engine context
  i18n/           i18next setup and he/en string files (a test checks both have the same keys)
  pages/          Screens: Home, Identify, Log, Learn, Settings
  components/     Shared UI bits
public/_headers   Security headers (CSP) for Cloudflare Pages and `vite preview`
e2e/              Playwright end-to-end, accessibility and security-header tests
docs/
  PROCESS.md      How we work: flow per feature, Definition of Done, CI gates
  ROADMAP.md      What to build next
  spec/           The product spec and research review (Hebrew, public edition)
  adr/            Architecture decision records
  specs/, plans/  Per-feature specs and implementation plans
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
