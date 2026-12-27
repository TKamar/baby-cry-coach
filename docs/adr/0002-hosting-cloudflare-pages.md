# 0002. Hosting on Cloudflare Pages, with strict security headers

**Status:** Accepted (2026-12-20). Hosting superseded by [0003](0003-hosting-cloudflare-workers.md) (2026-12-27); the security header policy still applies.

## Context

The app is a static PWA with no server code ([ADR 0001](0001-on-device-pwa-stack.md)). It needs free HTTPS hosting, a preview of every pull request, and production deploys only from `main`, which a ruleset protects: changes arrive by pull request with green checks. It also needs control over response headers, so a Content Security Policy can limit what the page may load. The product spec names Cloudflare Pages, and the owner approved it.

## Decision

- **Cloudflare Pages, connected to the GitHub repository** (Git integration).
  - Cloudflare runs `npm run build` and publishes `dist/`.
  - Every branch with a pull request gets a preview URL; `main` deploys to production.
  - No Cloudflare token or config file lives in the repository.
- **Security headers live in `public/_headers`**, which the build copies to `dist/`.
  - **Content Security Policy:**
    - scripts, styles, images, fonts, network connections, the manifest and the service worker may come only from the app's own origin;
    - no plugins, no frames inside the app, no `<base>` changes;
    - no site may frame the app;
    - no `unsafe-inline` and no `unsafe-eval`.
  - **Other headers:**
    - `X-Content-Type-Options: nosniff`;
    - `X-Frame-Options: DENY`;
    - `Referrer-Policy: strict-origin-when-cross-origin` (YouTube embeds need the origin as referrer);
    - `Permissions-Policy` denying camera, microphone, geolocation, payment and USB;
    - `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy` set to same-origin.
- **The tests run under the same headers.**
  - `vite preview` serves the `/*` block of `_headers`.
  - Every e2e test fails if the page reports a CSP violation.
  - `e2e/headers.spec.ts` pins the key directives.
- **Each feature widens only what it needs, in its own pull request.** For example:
  - `camera=(self)` and `microphone=(self)` for recording;
  - `frame-src https://www.youtube-nocookie.com` for embedded videos;
  - the model files and `'wasm-unsafe-eval'` for MediaPipe.

## Alternatives considered

- **Cloudflare Workers with static assets.**
  - Cloudflare's broader platform. It reads the same `_headers` file and has preview URLs per pull request.
  - It needs a `wrangler.jsonc` and gives nothing extra while the app has no server code.
  - Moving later means adding that file; `_headers` stays as it is.
- **GitHub Pages.** Free, but no custom response headers. A CSP `<meta>` tag cannot set `frame-ancestors`, and none of the other headers can be set at all. There are also no previews per pull request.
- **Netlify or Vercel.** Similar features. Vercel's free plan is for non-commercial use only.

## Consequences

- **Trusted Types are not enforced.**
  - `require-trusted-types-for 'script'` was tried. Chromium and WebKit then block `navigator.serviceWorker.register('./sw.js')` in the `registerSW.js` that vite-plugin-pwa injects, and the app loses offline support. The e2e suite caught this.
  - The app has no HTML sinks (`innerHTML`, `dangerouslySetInnerHTML`), and the CSP already forbids inline and injected scripts.
  - Revisit before the beta, or as soon as the app writes HTML: own the service-worker registration and add a Trusted Types policy.
- **HTTPS strictness (HSTS) is left to Cloudflare.**
  - `*.pages.dev` is on the HSTS preload list through `.dev`.
  - A custom domain gets HSTS in the zone's SSL settings.
- **Preview URLs are public but unlisted.** They hold no user data, because all data stays on the phone.
- **Production only moves when a pull request merges into `main`**, which requires every check. Cloudflare still builds previews of branches whose checks are red.
- **Lighthouse CI serves `dist/` without these headers.** The e2e header test covers them instead.
