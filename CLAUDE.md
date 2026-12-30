# CLAUDE.md

Guidance for Claude Code working in this repository.

## Product

A Hebrew-first, bilingual (he/en) PWA that helps parents understand why a baby is crying and what to do. It is a "listening coach", not a cry translator or medical device. Everything runs on the phone; no user media ever leaves the device.

## Commands

- Node 26 LTS (`.nvmrc`; `engines` allows 24+).
- `npm run dev`, `npm test` (unit, Vitest), `npm run lint`, `npm run build` (includes `tsc -b`).
- `npm run test:e2e`: Playwright on the production build, Android + iPhone profiles, he + en, with an axe accessibility scan. `npm run lhci`: Lighthouse budgets on `dist/` (run after `build`).
- Before committing: `npm test && npm run lint && npm run build`; before a PR also `npm run test:e2e && npm run lhci`. CI runs all of these plus `npm audit` and CodeQL.
- Stage 0 lab: `npm run lab:assets` (once: pinned model files and WASM into git-ignored `lab/public/mediapipe/`), then `npm run lab` (http://localhost:5174; `-- --host` for the phone's speed check).

## Workflow

Follow `docs/PROCESS.md` for every feature: spec (`docs/specs/`) → ADR for big decisions (`docs/adr/`) → UX/UI → plan (`docs/plans/`) → TDD on a feature branch → review (code + security) → browser check in both languages → PR with the template → the owner merges. Use the skills it names at each stage. Its Definition of Done is the bar for "done".

The product spec is `docs/spec/product-spec.md` (Hebrew, public edition; research in `docs/spec/research-cry-audio.md`). Read it before planning a feature, and keep its public-edition rules (`docs/spec/README.md`) when editing it.

## Commits

- The owner's git identity (Tomer Kamar, GitHub `TKamar`) is always the author. Claude is added only as a `Co-Authored-By:` trailer, never as the sole author. Never pass `--author` or set `GIT_AUTHOR_*` to Claude.
- Never push to `main` directly; open a PR.

## Rules

- **Both languages, always.** Every UI string goes in `src/i18n/locales/he.json` and `en.json` (a test enforces matching keys). Every content item has `he` and `en`.
- **RTL first.** Use logical Tailwind utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`), never `ml-*`/`mr-*`/`left-*`/`right-*`. Check every screen in Hebrew and English.
- **Content lives in `src/content/*.json`, not in components.** Weights and age values are data, not code.
- **The engine is pure.** `src/engine/` has no I/O, React or DB imports. Add a test in `score.test.ts` for every behaviour change; red flags must always win.
- **The sensors are pure too.** `src/sensors/` turns landmarks and sound scores into sign scores with no MediaPipe runtime, I/O, React or DB imports, and has tests for every measure.
- **The lab never ships.** `lab/` is a separate Vite page (`vite.lab.config.ts`); `vite.config.ts`, the build, the PWA precache and `public/_headers` never include it, and no file in `dist/` except the `_headers` comment may mention MediaPipe until a Stage 1 feature loads the models and widens the CSP for them. Never commit videos, file names, fingerprints or model files.
- **Engine returns codes, the UI translates them** (e.g. `Reason` objects, sign ids).
- **Original wording only.** Do not copy text, tables or images from course materials, and never use the original method's name or the course branding, in the app or anywhere in this public repository (docs and commit messages included).
- **No medical claims.** Say "worth checking", never "diagnoses" or "detects pain". Advice comes only from reviewed content files, never generated at runtime.
- **Privacy.** No accounts, no tracking cookies, no sending video or audio to any server or cloud AI.
- **Security headers.** `public/_headers` holds a strict CSP; every e2e test fails on a CSP violation. A feature that loads something new (camera, YouTube, model files) widens only the directive it needs, in the same PR. Never add `unsafe-inline` or `unsafe-eval`.
- **Free tools only** unless the owner decides otherwise.
- Mobile first: large tap targets, one-handed use, dark by default.

## Where things are

- `src/engine/score.ts`: scoring. `src/engine/age.ts`: age bands and growth spurts (values are guesses to review).
- `src/content/`: needs, signs (with weights), 25 combinations, red flags.
- `src/db/`: Dexie schema, log context and follow-up helpers.
- `src/sensors/`: Stage 0 sign scores (face, hands, body, crying). `lab/`: the Stage 0 lab (screens, MediaPipe runner, leave-one-family-out evaluation in `lab/analysis/`, numbers-only export). `docs/stage0/`: consent note and, later, results.
- `e2e/`: Playwright specs; `e2e/fixtures.ts` has the `lang` option, the CSP-violation guard and helpers that read texts from the locale files.
- `public/_headers`: production response headers (Cloudflare serves them with the static files); `vite.config.ts` serves its `/*` block in `vite preview`. `wrangler.jsonc`: the Cloudflare Worker, static files only ([ADR 0003](docs/adr/0003-hosting-cloudflare-workers.md)).
- `docs/PROCESS.md`: how we work. `docs/ROADMAP.md`: what to build next. `docs/adr/`: decisions.
