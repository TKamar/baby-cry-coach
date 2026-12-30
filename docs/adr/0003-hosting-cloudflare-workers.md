# 0003. Hosting on Cloudflare Workers, as static assets

**Status:** Accepted (2026-12-27). Supersedes the hosting part of [0002](0002-hosting-cloudflare-pages.md). The security header policy in 0002 still applies, unchanged.

## Context

- [ADR 0002](0002-hosting-cloudflare-pages.md) chose Cloudflare Pages with Git integration.
- When the owner connected the repository, Cloudflare's dashboard led to Workers rather than Pages, and it deployed the app as a Worker with static assets, built by Workers Builds. Cloudflare's own Pages guide now recommends Workers Builds for new Git-connected projects.
- Cloudflare configured that Worker automatically. Its settings lived only in the dashboard, not in the repository.
- The live site was checked on 2026-12-27:
  - every response carries the policy from `public/_headers`;
  - the service worker installs, and the app reloads offline;
  - the browser reports no Content Security Policy violations.

## Decision

- **Cloudflare Workers with static assets, built from GitHub by Workers Builds.**
  - `main` deploys to production at https://baby-cry-coach.tomer-kamar.workers.dev.
  - Other branches get a Cloudflare Preview: a separate copy of the Worker, named after the branch, with its own URL on the same `workers.dev` subdomain (`<branch>-baby-cry-coach.tomer-kamar.workers.dev`).
- **`wrangler.jsonc` in the repository describes the Worker.**
  - It serves static assets only: the `dist/` folder. There is no Worker script, no binding and no server code.
  - Unknown paths return the app page (`single-page-application`), as Pages did. The app uses hash routes (`#/identify`), so this only affects mistyped URLs.
  - It turns on `workers.dev` and preview URLs.
  - It has an empty `previews` block. `wrangler preview` refuses to run without one, and an empty block means a Preview uses the same settings as production: the same files and the same `_headers`.
- **Build and deploy:**
  - Cloudflare runs `npm run build`, then `npx wrangler deploy` on `main` and `npx wrangler preview` (open beta) on other branches.
  - Node comes from `.nvmrc`.
- **Security headers are unchanged.** Workers static assets read the same `_headers` file that Pages did.
- **Wrangler is not a project dependency.**
  - Only Cloudflare's build runs it, and as a dependency it would add a large package tree (including a local Workers runtime) to every `npm ci` and `npm audit`.
  - The build fetches it with `npx`.
  - If a new Wrangler release breaks a deploy, pin the major version in the dashboard's deploy command (for example, `npx wrangler@4 deploy`).

## Alternatives considered

- **Recreate the site as a Pages project, as 0002 said.** It is possible, but Cloudflare now steers new Git projects to Workers. The same `_headers` file works on both, and nothing would be gained except a second project to clean up.
- **Leave the configuration in the dashboard only.** It works today, but the setup can't be reviewed in a pull request, and it would be lost if the Worker were recreated.

## Consequences

- **Where settings live:**
  - The Worker's own settings live in `wrangler.jsonc`, and they win over the dashboard on every deploy. Change them in the repository.
  - The build settings (build and deploy commands, which branches build) stay in the Cloudflare dashboard.
- **HTTPS strictness (HSTS):** `*.workers.dev` is on the HSTS preload list through `.dev`. A custom domain later gets HSTS in its zone settings.
- **Preview URLs** are public but unlisted, as with Pages. They hold no user data, because all data stays on the phone. On the free plan Cloudflare keeps up to 100 Previews per Worker and deletes the oldest after that.
- **Production still moves only when a pull request merges into `main`**, which requires every check.
- **0002's other consequences still hold:**
  - Trusted Types are not enforced.
  - Lighthouse CI serves `dist/` without these headers, so the e2e header test covers them.
