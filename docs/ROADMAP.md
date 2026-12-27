# Roadmap

From the [product spec](spec/product-spec.md). Stages 0 to 2 cost nothing.

## Stage 0: feasibility (1–2 weeks)

- [x] Test page that runs MediaPipe (`@mediapipe/tasks-vision` Face, Hand and Pose Landmarker; `@mediapipe/tasks-audio` YAMNet) on real baby videos, with consent: the [Stage 0 lab](../README.md#stage-0-lab) (`lab/`, `npm run lab`). [Design](specs/2026-12-24-stage0-sensor-feasibility.md), [consent note](stage0/consent-he.md). The clips are the owner's and friends' phone videos.
- [ ] Decide per sign whether the sensors detect it reliably, against the owner's blind labels (a second person labels a sample, to show how far two people agree). **Camera** when both the caught and quiet rates reach 75%, **confirm** (pre-ticked for the parent) at 60%, otherwise **ask**: the sign stays a "guided observation" question. Each family is judged with a cut-off learned from the other families only, so a sign needs at least 3 families with it and 3 without. Results go in `docs/stage0/`.

## Stage 1: MVP (4–6 weeks)

- [ ] Video (8–15 s) or audio-only capture, analysed on the phone; the video never leaves the device.
- [ ] Guided observation: up to 2 tap questions for signs the sensors could not see.
- [ ] Sound buttons play an example on long press; pre-select the likely sound.
- [x] "Did it help?" follow-up after 10 minutes, updating per-baby `personalWeights`. (In-app card on Home; the phone is not notified while the app is closed.)
- [ ] Push reminder for the follow-up when the app is in the background (needs Notifications permission; check iOS PWA support).
- [x] Age-based weekly card ("your week"): growth spurts, wake windows, milestones, safe sleep. Content in `src/content/weeks.json` still needs professional review.
- [ ] Embedded YouTube lessons per sound (embed only, list in a JSON file).
- [x] Onboarding with disclaimer; first-run baby profile (can be skipped).
- [x] Hosting on Cloudflare Workers, as static files: https://baby-cry-coach.tomer-kamar.workers.dev ([ADR 0003](adr/0003-hosting-cloudflare-workers.md)).
- [ ] Cloudflare Web Analytics (the owner decides first; it needs a CSP change).
- [ ] Professional review of all medical content and red flags.

## Stage 2: open beta

- [ ] Practice mode (guess the sound, get feedback).
- [ ] Listening mode (detects crying while the app is open).
- [ ] Log insights ("most evening crying was gas").
- [ ] Optional two-parent sync (Supabase free tier; log and settings only, never media).

## Stage 3: app stores

- [ ] Wrap with Capacitor; Google Play first ($25 once), App Store later ($99/year).

## Open questions

- App name and branding in both languages (without the original method's name).
- Who reviews the medical content and red flags.
