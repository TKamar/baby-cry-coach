# 0001. On-device PWA stack

**Status:** Accepted (recorded 2026-12-20 for the stack chosen in the initial scaffold)

## Context

Parents use the app at night, one-handed, often on poor connections. The product promise is that no video, audio or personal data leaves the phone, that it costs nothing to run in its early stages, and that it works in Hebrew (RTL) and English. The advice must be explainable and reviewable, not generated at runtime.

## Decision

- **Progressive Web App** built with React, TypeScript and Vite (`vite-plugin-pwa`): installable from the browser, works offline, one codebase for Android and iPhone. App stores later through Capacitor if needed.
- **No backend.** All data lives on the phone in IndexedDB through Dexie. Export and delete are in Settings.
- **Rule-based scoring engine** in `src/engine/`: a pure function with tests, weights and age values in JSON content files, so results are explainable ("based on") and tunable without code changes.
- **i18next** with Hebrew as the default and logical (RTL-safe) Tailwind utilities.
- **Static hosting** with HashRouter, so any static host works without rewrite rules.

## Consequences

- Privacy and cost are strong: nothing to breach server-side, nothing to pay for.
- No sync between parents' phones until an optional, opt-in sync is designed (roadmap stage 2), which will need its own ADR.
- Clearing browser data erases the log; export is the backup.
- Sensor-based analysis (camera, microphone) must run on the device (e.g. MediaPipe), which limits model size and needs a feasibility check (roadmap stage 0).
- Background reminders are limited by what browsers allow PWAs to do, especially on iPhone.
