## Summary

<!-- What changes for the parent using the app, and why. -->

**Spec / plan:** <!-- docs/specs/… and docs/plans/… (or "small fix") -->

## Screenshots

<!-- Phone-size screenshots of changed screens, in Hebrew and English. -->

| עברית | English |
|-------|---------|
|       |         |

## Content to review

<!-- Advice or health-related texts added or changed (src/content, red flags, weekly card). "None" if none. -->

## Definition of Done (docs/PROCESS.md)

- [ ] Unit and e2e tests pass (he + en, mobile-chrome + mobile-safari), including the axe scan
- [ ] New behaviour has a test that failed first; engine changes tested in `score.test.ts`, red flags still win
- [ ] Lint, build and Lighthouse pass
- [ ] Every new string in `he.json` and `en.json`; logical utilities only
- [ ] No user data leaves the device; no new third-party scripts, trackers or cookies
- [ ] Docs updated (README / ROADMAP / CLAUDE.md) where needed
- [ ] Reviewed; findings fixed or answered
