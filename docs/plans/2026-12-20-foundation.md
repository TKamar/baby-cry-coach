# Foundation (process, CI, security) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put professional guard rails around the app before more features: a pinned LTS Node, no known vulnerabilities, end-to-end + accessibility + Lighthouse checks and security scanning in CI, and a written development process.

**Architecture:** No app behaviour changes except fixes the new accessibility checks demand. Quality gates run in GitHub Actions on every PR: the existing unit/lint/build job, a Playwright job (Android Chrome + iPhone Safari profiles, Hebrew and English) with axe-core, Lighthouse CI on the built `dist/`, `npm audit`, and CodeQL. Dependabot keeps npm packages and actions current.

**Tech Stack:** Node 26 LTS, npm overrides, @playwright/test 1.66, @axe-core/playwright 4.14, @lhci/cli 0.18, GitHub Actions (checkout/setup-node/upload-artifact v7, CodeQL), Dependabot.

**Spec:** Agreed in conversation on 2026-12-20 (foundation PR, item 1 of the proposed order). Requirements: process docs + CLAUDE.md workflow section; Node LTS pinned locally and in CI; e2e at phone size in he/en with axe; CodeQL; npm audit gate; Lighthouse CI; fix the 3 Dependabot alerts with overrides; dependabot.yml.

## Global Constraints

- Free tools only (CLAUDE.md). Nothing in CI may send user data anywhere; Lighthouse reports stay as workflow artifacts (`target: filesystem`), never public upload.
- Node: `.nvmrc` = `26`; `engines.node` = `>=24`; CI reads `node-version-file: .nvmrc`.
- Every UI string in both `he.json` and `en.json`; logical Tailwind utilities only (RTL first).
- Tests read UI text from the locale JSON files, never hard-coded strings, so they follow copy changes.
- GitHub Actions pinned to full commit SHAs of their latest release, with the tag in a trailing comment; workflows use least-privilege `permissions`.
- Commits: the owner's git identity is the author; Claude only as `Co-Authored-By`.
- Out of scope (need the owner's decision first): branch protection, Cloudflare Pages and its `_headers` security headers, exporting the product spec into the repo.

## Review Focus

1. **The glob 14 override silently changes the precache list.** Expect the same `precache  13 entries` from `npm run build`, and `dist/sw.js` still lists `index.html`. (Task 1, Step 4.)
2. **Vitest picks up Playwright specs** (`*.spec.ts`) and fails. Expect vitest to run only `src/**/*.test.ts`. (Task 2, Step 1.)
3. **iPhone Safari differs from Chrome** (date inputs, IndexedDB, `tel:` links). Expect every e2e spec to pass in both the `mobile-chrome` and `mobile-safari` projects. (Task 2.)
4. **Service worker or IndexedDB state leaks between tests** and makes them order-dependent. Expect each test to start at onboarding (fresh browser context). (Task 2, onboarding spec.)
5. **Noisy CI performance scores** fail unrelated PRs. Expect performance to be a warning; accessibility is the hard gate. (Task 3.)

---

### Task 1: Node LTS pin and vulnerability fix

**Files:**
- Create: `.nvmrc`
- Modify: `package.json` (engines, overrides), `package-lock.json`, `.github/workflows/ci.yml` (node-version-file), `README.md` (Node requirement)

- [ ] **Step 1:** Run `npm audit --audit-level=moderate`. Expected: FAIL, 4 moderate (glob, minimatch, workbox-build, vite-plugin-pwa).
- [ ] **Step 2:** Add `.nvmrc` with `26`; in `package.json` add `"engines": { "node": ">=24" }` and `"overrides": { "workbox-build": { "glob": "^14.0.9" } }`; run `npm install`.
- [ ] **Step 3:** Run `npm audit --audit-level=moderate` and `npm ls glob minimatch`. Expected: `found 0 vulnerabilities`; workbox-build → glob 14.x → minimatch ≥ 11.0.8.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run build`. Expected: all pass, `precache  13 entries`, and `grep -c index.html dist/sw.js` ≥ 1.
- [ ] **Step 5:** In `ci.yml` replace `node-version: 22` with `node-version-file: .nvmrc`; README: "Requires Node.js 24 or newer (26 LTS recommended, see `.nvmrc`)".
- [ ] **Step 6:** Commit `build: pin Node 26 LTS and override glob to fix audit alerts`.

### Task 2: End-to-end tests with accessibility checks

**Files:**
- Create: `playwright.config.ts`, `tsconfig.e2e.json`, `e2e/fixtures.ts`, `e2e/onboarding.spec.ts`, `e2e/identify.spec.ts`, `e2e/follow-up.spec.ts`, `e2e/a11y.spec.ts`, `e2e/pwa.spec.ts`
- Modify: `package.json` (devDeps, `test:e2e` script), `vite.config.ts` (vitest `include`), `tsconfig.json` (reference), `.gitignore` (`test-results/`, `playwright-report/`, `.playwright-mcp/`), `.github/workflows/ci.yml` (e2e job), any component the axe scan flags

**Interfaces:**
- Produces (`e2e/fixtures.ts`): `test` extended with option `lang: 'he' | 'en'` (default `'he'`; set via `addInitScript` → `localStorage.lang`), `strings(lang)` returning the parsed locale JSON, and `skipOnboarding(page, lang)` that clicks accept then skip.
- Config: `webServer` runs `npm run build && npm run preview -- --port 4173 --strictPort`; `baseURL` `http://localhost:4173/`; projects `mobile-chrome` (`devices['Pixel 7']`) and `mobile-safari` (`devices['iPhone 14']`); `retries: process.env.CI ? 1 : 0`; `reporter: [['list'], ['html', { open: 'never' }]]`.

- [ ] **Step 1:** In `vite.config.ts` set `test.include: ['src/**/*.test.ts']`. Install `@playwright/test@^1.66.1` and `@axe-core/playwright@^4.14.1` as devDependencies; add script `"test:e2e": "playwright test"`; add `tsconfig.e2e.json` (bundler resolution, `resolveJsonModule`, `types: ["node"]`, include `e2e` and `playwright.config.ts`) and reference it from `tsconfig.json`. Run `npx playwright install chromium webkit`.
- [ ] **Step 2: Write the specs** (each runs for `he` and `en` via `test.describe` per lang):
  - `onboarding.spec.ts` — `first run shows the disclaimer, then the profile step, then home`: `html[dir]` is `rtl` for he / `ltr` for en; disclaimer text visible; after skip the nav is visible and URL hash is `#/`.
  - `identify.spec.ts` — `none of these → yawning → not sure shows a result with the follow-up note` (result shows `identify.primary` label and `followUp.scheduled` text with 10); `a red flag shows the emergency screen` (link `href` is `tel:101`).
  - `follow-up.spec.ts` — with `page.clock.install()` before navigation: finish an identify flow, `page.clock.fastForward('11:00')`, go to `#/`: heading `followUp.title` visible; click the first action button: `followUp.thanks` visible; reload: card gone.
  - `a11y.spec.ts` — for onboarding, home, each identify step, learn, settings: `new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()`; expect no violations with impact `serious` or `critical` (print ids + targets on failure).
  - `pwa.spec.ts` — `the app is installable offline-first`: manifest link resolves with `name`, `start_url`, `display: standalone`; `navigator.serviceWorker.ready` resolves.
- [ ] **Step 3:** Run `npm run test:e2e`. Expected: functional specs PASS; `a11y.spec.ts` may FAIL — record every violation id.
- [ ] **Step 4:** Fix each reported violation at its source (likely: small text in `text-slate-500` on dark backgrounds below 4.5:1 → `text-slate-400`; icon-only or unlabeled controls → `aria-label` from i18n in both locales). No `disableRules`.
- [ ] **Step 5:** Run `npm run test:e2e` and `npm test && npm run lint && npm run build`. Expected: all PASS in both projects.
- [ ] **Step 6:** Add CI job `e2e` (needs `check`): checkout, setup-node from `.nvmrc` with npm cache, `npm ci`, `npx playwright install --with-deps chromium webkit`, `npm run test:e2e`, and on failure upload `playwright-report/` with `actions/upload-artifact` (7-day retention).
- [ ] **Step 7:** Commit `test: add Playwright e2e and axe accessibility checks (he/en, Android + iPhone)` plus a separate `fix(a11y): ...` commit for the UI fixes.

### Task 3: Lighthouse CI

**Files:**
- Create: `lighthouserc.json`
- Modify: `package.json` (devDep `@lhci/cli@^0.18.0`, script `"lhci": "lhci autorun"`), `.gitignore` (`.lighthouseci/`), `.github/workflows/ci.yml` (lighthouse job)

- [ ] **Step 1:** `lighthouserc.json`: `collect.staticDistDir: "./dist"`, `numberOfRuns: 3`, mobile emulation (default); `assert.assertions`: `categories:accessibility` `["error", {"minScore": 0.95}]`, `categories:best-practices` `["error", {"minScore": 0.9}]`, `categories:performance` `["warn", {"minScore": 0.85}]`; `upload.target: "filesystem"`, `outputDir: ".lighthouseci"`.
- [ ] **Step 2:** Run `npm run build && npm run lhci`. Expected: assertions pass (fix any error-level failure at its source, as in Task 2 Step 4).
- [ ] **Step 3:** CI job `lighthouse` (needs `check`): build, `npm run lhci`, upload `.lighthouseci/` as artifact always.
- [ ] **Step 4:** Commit `ci: add Lighthouse CI with accessibility and best-practice budgets`.

### Task 4: Security scanning and dependency updates

**Files:**
- Create: `.github/workflows/codeql.yml`, `.github/dependabot.yml`
- Modify: `.github/workflows/ci.yml` (permissions, audit steps, SHA-pinned actions)

- [ ] **Step 1:** In `ci.yml`: top-level `permissions: contents: read`; `concurrency` per ref with cancel-in-progress; after `npm ci` add `npm audit --omit=dev --audit-level=moderate` (shipped code: strict) and `npm audit --audit-level=high` (build tooling). Pin `actions/checkout`, `actions/setup-node`, `actions/upload-artifact` to the commit SHAs of their latest v7 releases (`gh api repos/<action>/git/ref/tags/<tag>`), tag in a comment.
- [ ] **Step 2:** `codeql.yml`: on push to main, pull_request, and weekly cron; `permissions: security-events: write, contents: read, actions: read`; `github/codeql-action` init/analyze (SHA-pinned) with `languages: javascript-typescript`, `build-mode: none`, `queries: security-extended`.
- [ ] **Step 3:** `dependabot.yml`: `npm` and `github-actions`, weekly, minor+patch grouped per ecosystem, open-PR limit 5.
- [ ] **Step 4:** Validate: parse every file in `.github/` with `npx --yes yaml@2 valid < <file>` (exit 0 = valid). After the push in Task 6, `gh run list --branch foundation` must show CI and CodeQL runs (no "workflow file issue").
- [ ] **Step 5:** Commit `ci: least-privilege workflows, audit gate, CodeQL and Dependabot`.

### Task 5: Development process documents

**Files:**
- Create: `docs/PROCESS.md`, `docs/adr/README.md`, `docs/adr/0001-on-device-pwa-stack.md`, `.github/pull_request_template.md`
- Modify: `CLAUDE.md` (Workflow + Commits sections, new commands), `README.md` (commands table, docs layout)

- [ ] **Step 1:** `docs/PROCESS.md`: the per-feature flow (spec → UX/UI → plan → build → review → verify → PR → deploy) with the output path and skill for each stage; Definition of Done (unit + e2e + a11y green in both languages, both browsers; reviewed; docs updated; content changes reviewed); folder conventions (`docs/specs/`, `docs/plans/`, `docs/adr/`); audit policy (fix, or record a dated exception in the PR); content-review rule for medical texts; product spec location (Claude Doc "אפיון אפליקציית שפת התינוקות", to be exported to `docs/spec/`).
- [ ] **Step 2:** `docs/adr/README.md` (format: Context / Decision / Consequences, numbered, immutable once accepted) and `0001-on-device-pwa-stack.md` recording the existing choice: React + Vite PWA, Dexie/IndexedDB, rule-based engine, no backend — because of privacy, cost and offline use.
- [ ] **Step 3:** PR template: Summary, linked spec/plan, Definition-of-Done checklist (copied from PROCESS.md), screenshots he/en.
- [ ] **Step 4:** `CLAUDE.md`: add `npm run test:e2e`, `npm run lhci`, Node 26 via `.nvmrc`; a **Workflow** section pointing to `docs/PROCESS.md`; a **Commits** rule (owner is the author; Claude only `Co-Authored-By`, never alone). README: commands table + `docs/` layout.
- [ ] **Step 5:** Commit `docs: development process, ADR log and PR template`.

### Task 6: Integrate

- [ ] **Step 1:** Full local run: `npm test && npm run lint && npm run build && npm run test:e2e && npm run lhci`. Expected: all pass.
- [ ] **Step 2:** `/code-review` on the branch diff and `security-review`; fix real findings.
- [ ] **Step 3:** Push `foundation`, open the PR with the template filled in; confirm every CI job (check, e2e, lighthouse, CodeQL) is green. The owner merges.
