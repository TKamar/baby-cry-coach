# Development process

How every change to Listening Coach is specified, built, checked and shipped. The goal: each feature arrives with a written reason, tests that prove it, a review, and a green CI, in both languages and on both Android and iPhone.

## The flow for each feature

| # | Stage | Output | Skill / tool |
|---|-------|--------|--------------|
| 1 | **Spec** | Problem, users, behaviour, edge cases, acceptance criteria → `docs/specs/YYYY-MM-DD-<topic>.md` | `superpowers:brainstorming` |
| 2 | **Decisions** | One ADR per significant technology or architecture choice → `docs/adr/NNNN-<title>.md` | `engineering:architecture` |
| 3 | **UX/UI** | Screens and states in Hebrew (RTL) and English, mobile first; design-system changes | `frontend-design`, Figma (`figma-generate-design`, `figma-generate-library`) |
| 4 | **Plan** | Small tasks, each with its tests → `docs/plans/YYYY-MM-DD-<topic>.md` | `superpowers:writing-plans` |
| 5 | **Build** | Feature branch; tests first; one commit per task | `superpowers:test-driven-development`, `superpowers:executing-plans` or `superpowers:subagent-driven-development`, `superpowers:systematic-debugging` |
| 6 | **Review** | Correctness, security, simplicity; findings fixed with a test | `/code-review`, `security-review`, `simplify`, `superpowers:requesting-code-review` |
| 7 | **Verify** | The real app in a browser, phone size, he + en | `superpowers:verification-before-completion`, Playwright |
| 8 | **Integrate** | Pull request using the template; all CI jobs green; the owner merges | `superpowers:finishing-a-development-branch` |
| 9 | **Deploy** | Cloudflare Pages: a preview URL per PR, production from `main` ([ADR 0002](adr/0002-hosting-cloudflare-pages.md)); open the preview on a phone in he + en before merging | `engineering:deploy-checklist` |

Small fixes may skip stages 1–4, never 5–8.

## Definition of Done

- [ ] Unit tests (`npm test`) and e2e tests (`npm run test:e2e`) pass, including the axe accessibility scan, in Hebrew and English, on `mobile-chrome` and `mobile-safari`.
- [ ] New behaviour has a test that failed before the change. Engine changes have a test in `src/engine/score.test.ts`; red flags still win.
- [ ] `npm run lint`, `npm run build` and `npm run lhci` pass.
- [ ] Every new UI string is in `he.json` and `en.json`; layouts use logical utilities only (`ms-*`, `pe-*`, `start-*`…).
- [ ] No user media or personal data leaves the device; no new third-party scripts, trackers or cookies.
- [ ] Anything new the page loads (a script, frame, media or connection) is allowed in `public/_headers` by the narrowest directive, and the e2e suite reports no CSP violations.
- [ ] Medical or advice texts are marked for professional review (see below).
- [ ] README, ROADMAP and CLAUDE.md updated when behaviour, commands or structure change.
- [ ] Reviewed, and every finding fixed or answered in the PR.

## Quality gates in CI

| Job | What it checks | Fails the PR |
|-----|----------------|--------------|
| `check` | Lint, unit tests, type-check and build | yes |
| `audit` | `npm audit`: moderate+ in production dependencies, high+ in the whole tree | yes |
| `e2e` | Playwright on Pixel 7 (Chromium) and iPhone 14 (WebKit), he + en, with axe WCAG 2.1 A/AA | yes |
| `lighthouse` | Accessibility ≥ 0.95 and best practices ≥ 0.9 fail; performance ≥ 0.85 warns | yes (a11y, best practices) |
| `CodeQL` | Static security analysis (`security-extended`), also weekly | for new alerts at or above the code-scanning threshold (by default: error, or high/critical security severity) |

The repository ruleset `main` protects the branch:
- Changes arrive only through a pull request. No direct pushes, force pushes or deletion, for admins too.
- `check`, `audit`, `e2e`, `lighthouse` and `analyze` (CodeQL) must pass, on a branch that is up to date with `main`.
- CodeQL alerts at error, high or critical severity block the merge.
- Review threads must be resolved.
- The owner can bypass only inside a pull request (see the audit exception below).

Dependabot opens weekly grouped update PRs for npm packages and GitHub Actions. Actions are pinned to commit SHAs.

### When `npm audit` fails

The audit has its own job, so every other check still reports on the change.

1. Fix it in the same PR: update the package, or add an `overrides` entry and explain it in the commit message.
2. If no fixed version exists yet: open a dated issue with the advisory link, whether the vulnerable code reaches users (production dependency, or service-worker code that is bundled from build tools) or only runs at build time, and when to revisit. The owner then decides whether to merge with only the `audit` job red (the owner's ruleset bypass, which works only inside a pull request). `npm audit` has no allowlist, so that issue is the record of the exception; the weekly Dependabot update picks up the fix when it ships.

## Branches and commits

- Work on a feature branch; never push to `main` directly. The owner merges PRs.
- The owner's git identity is always the commit author. Claude appears only as a `Co-Authored-By:` trailer, never as the sole author.
- Commit messages: a short imperative subject with a type prefix (`feat:`, `fix:`, `test:`, `ci:`, `build:`, `docs:`), and a body explaining why.

## Content review

Texts that give advice or touch health (`src/content/*.json`, red flags, the weekly card) are drafts until a health professional reviews them. Changes to them are listed in the PR under "Content to review". Never say the app diagnoses or detects anything; say "worth checking".

## Where things are written

| Folder | Holds |
|--------|-------|
| `docs/spec/` | The product spec. Today it lives in the Claude Doc "אפיון אפליקציית שפת התינוקות"; it should be exported here so every session can read it. |
| `docs/specs/` | Per-feature specs |
| `docs/plans/` | Implementation plans |
| `docs/adr/` | Architecture decision records ([format](adr/README.md)) |
| `docs/ROADMAP.md` | What to build next |
