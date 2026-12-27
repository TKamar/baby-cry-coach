# Architecture decision records

One short file per significant decision: a technology, a structure, or a trade-off that would be expensive to reverse.

- Name: `NNNN-short-title.md`, numbered in order (`0001`, `0002`, …).
- Sections: **Status** (Proposed, Accepted, or Superseded by NNNN), **Context**, **Decision**, **Consequences**.
- An accepted ADR is not edited. To change a decision, write a new ADR that supersedes it, and update the old one's status line only.

| # | Decision | Status |
|---|----------|--------|
| [0001](0001-on-device-pwa-stack.md) | On-device PWA stack | Accepted |
| [0002](0002-hosting-cloudflare-pages.md) | Hosting on Cloudflare Pages, with strict security headers | Hosting superseded by 0003; header policy accepted |
| [0003](0003-hosting-cloudflare-workers.md) | Hosting on Cloudflare Workers, as static assets | Accepted |
