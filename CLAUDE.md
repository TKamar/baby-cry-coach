# CLAUDE.md

Guidance for Claude Code working in this repository.

## Product

A Hebrew-first, bilingual (he/en) PWA that helps parents understand why a baby is crying and what to do. It is a "listening coach", not a cry translator or medical device. Everything runs on the phone; no user media ever leaves the device.

## Commands

- `npm run dev`, `npm test`, `npm run lint`, `npm run build` (build includes `tsc -b`).
- Run `npm test && npm run lint && npm run build` before committing. CI runs the same.

## Rules

- **Both languages, always.** Every UI string goes in `src/i18n/locales/he.json` and `en.json` (a test enforces matching keys). Every content item has `he` and `en`.
- **RTL first.** Use logical Tailwind utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`), never `ml-*`/`mr-*`/`left-*`/`right-*`. Check every screen in Hebrew and English.
- **Content lives in `src/content/*.json`, not in components.** Weights and age values are data, not code.
- **The engine is pure.** `src/engine/` has no I/O, React or DB imports. Add a test in `score.test.ts` for every behaviour change; red flags must always win.
- **Engine returns codes, the UI translates them** (e.g. `Reason` objects, sign ids).
- **Original wording only.** Do not copy text, tables or images from course materials, and never use the "Dunstan" name or the course branding in the app.
- **No medical claims.** Say "worth checking", never "diagnoses" or "detects pain". Advice comes only from reviewed content files, never generated at runtime.
- **Privacy.** No accounts, no tracking cookies, no sending video or audio to any server or cloud AI.
- **Free tools only** unless the owner decides otherwise.
- Mobile first: large tap targets, one-handed use, dark by default.

## Where things are

- `src/engine/score.ts`: scoring. `src/engine/age.ts`: age bands and growth spurts (values are guesses to review).
- `src/content/`: needs, signs (with weights), 25 combinations, red flags.
- `src/db/`: Dexie schema and log context.
- `docs/ROADMAP.md`: what to build next.
