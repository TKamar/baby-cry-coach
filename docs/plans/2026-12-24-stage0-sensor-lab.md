# Stage 0 Sensor Lab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local test page (the "lab") that runs MediaPipe on labelled baby-video segments and decides, sign by sign, whether the phone can see it (camera / confirm / ask), plus the pure sign-scoring code Stage 1 will reuse.

**Architecture:** `src/sensors/` holds pure functions from model output (landmarks, blendshapes, audio class scores) to one score per sign per segment; no MediaPipe runtime, I/O or React. `lab/` is a separate Vite page (`vite.lab.config.ts`, `npm run lab`) that is never part of `npm run build`: it opens video files, stores labels and results in its own IndexedDB, runs MediaPipe in the browser, scores segments with `src/sensors`, evaluates them with leave-one-video-out cut-offs, and exports a numbers-only JSON.

**Tech Stack:** TypeScript 7, React 19, Vite 8, Tailwind 4, Dexie 4, Vitest 5, `@mediapipe/tasks-vision` and `@mediapipe/tasks-audio` 1.5.0 (Apache-2.0).

**Spec:** [docs/specs/2026-12-24-stage0-sensor-feasibility.md](../specs/2026-12-24-stage0-sensor-feasibility.md) (approved 2026-12-24). Read it first; its "Scoring and the decision" section is binding.

## Global Constraints

- No video, frame or sound leaves the device. The lab makes no network request except loading its own files from the dev server; models are fetched once by `npm run lab:assets`, at setup.
- Video files, file names and file hashes never enter git or the export. Model and WASM files never enter git (`lab/public/mediapipe/` is git-ignored).
- The production app is unchanged: `vite.config.ts`, `public/_headers`, the PWA precache and `dist/` contain nothing from `lab/` or MediaPipe.
- `src/sensors/` is pure like `src/engine/`: no MediaPipe runtime imports, no I/O, React or DB. It defines its own input types.
- Outcome bars: **camera** caught ≥ 0.75 and quiet ≥ 0.75; **confirm** both ≥ 0.60; **ask** otherwise; **not-enough-clips** when fewer than 5 present or 5 absent counted segments, or either group from fewer than 3 videos.
- Segment length 10 s (8–10 s allowed at a video's end; shorter is rejected). Analysis at 10 fps; 5 fps = every other frame.
- Labeller A (the owner) decides outcomes; labeller B only feeds the agreement table. Labels are blind: no scores are shown for a segment before A's labels are saved; A's labels lock once the segment has a result; B's labels lock once saved; B never sees A's labels or any score.
- Lab UI is English only and is not part of the app's he/en locale files.
- Never use the original method's name anywhere (code, docs, commits).
- Commits: the owner's identity is the author; end messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **MediaPipe VIDEO mode rejects timestamps that do not increase.** Running a second segment, or re-running one, must work in the same session. (Task 6: `createClock` test; Task 7 manual check runs two segments back to back and one again.)
2. **A video Chrome cannot decode (iPhone HEVC on Windows) or one without sound.** Expect a clear message within seconds, not a hang; no sound gives `cry: null` and no loudness, and the segment's signs still score. (Task 3 `cryScore([])`; Task 6 `mixToMono` bounds; Task 7 manual checks with a sound-less clip and an undecodable file.)
3. **Segments at a video's end and videos under 10 s.** Expect 8–10 s segments allowed at the end, shorter ones rejected, never a seek past the end. (Task 5 `makeSegment` tests.)
4. **The phone opens the lab over plain HTTP, where `crypto.subtle` does not exist.** Expect the speed check to work there (it never hashes or stores), and the labelling screens to say they need the computer. (Task 7 manual check on a phone or with a LAN address.)
5. **The production build picks up the lab or MediaPipe.** Expect `npm run build` to report the same precache entry count as `main` and `dist/` to contain no `mediapipe` string. (Task 8 verification.)

---

### Task 1: Sensor types, geometry and face scores

**Files:**
- Create: `src/sensors/types.ts`, `src/sensors/geometry.ts`, `src/sensors/face.ts`
- Test: `src/sensors/geometry.test.ts`, `src/sensors/face.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  - `interface Point { x: number; y: number; z?: number; visibility?: number }` (normalised image coordinates)
  - `interface FaceFrame { landmarks: Point[]; blendshapes: Record<string, number>; yawDeg: number }`
  - `interface Frame { t: number; face: FaceFrame | null; hands: Point[][]; pose: Point[] | null }` (`t` = seconds from segment start; each hand 21 points; pose 33 points)
  - `const SENSOR_SIGN_IDS = ['oval_mouth','yawning','furrowed_brows','sucking','rooting','hand_to_mouth','eye_rubbing','clenched_fists','legs_drawn_up','writhing','squirming'] as const`; `type SensorSignId`; `type SignScores = Record<SensorSignId, number | null>`
  - `interface FoundRates { face: number; hands: number; pose: number }`
- Produces (`geometry.ts`): `distance(a: Point, b: Point): number` (2D); `angleDeg(a: Point, vertex: Point, c: Point): number`; `yawFromMatrix(m: number[]): number` (MediaPipe `Matrix.data`, 4×4; verify the layout in Task 7 by turning a head); face landmark helpers `mouthCenter(face)` (mean of 13, 14), `eyeCenters(face)` (mean of 33+133, and of 362+263), `faceWidth(face)` (distance 234↔454), `mouthAspect(face)` (distance 13↔14 over distance 61↔291).
- Produces (`face.ts`), every score `null` when no frame has a face:
  - `ovalMouth(frames): number | null`: share of face frames with an open, rounded mouth (`jawOpen` and `mouthAspect`).
  - `yawning(frames, fps): number | null`: longest run, in seconds, of frames with a wide-open jaw and closing eyes (`eyeBlinkLeft/Right`).
  - `furrowedBrows(frames): number | null`: 90th percentile of the mean of `browDownLeft` and `browDownRight`.
  - `sucking(frames, fps): number | null`: share of `jawOpen` signal power in 1 Hz to min(3, fps/2) Hz (DFT over the face frames, mean removed); `null` also when faces are found in under half the frames.
  - `rooting(frames): number | null`: number of head swings of at least 15° (a swing is a one-way yaw move between two turning points; smaller wobbles do not end a swing).

- [ ] **Step 1: Write the failing tests.** Build frames with a small helper (`faceFrame({ jawOpen, ... }, { yawDeg, mouth: 'round' | 'closed' })`).
  - `SENSOR_SIGN_IDS` all exist in `src/content/signs.json`.
  - `angleDeg` of collinear points is 180, of a right angle 90; `yawFromMatrix` of the identity is 0 and of a 30° rotation about Y is 30 (±0.5).
  - `ovalMouth`: all frames round and open → 1; all closed → 0; half and half → 0.5; no face → `null`.
  - `yawning`: 20 open-jaw, closed-eye frames at 10 fps → 2 (s); open jaw with open eyes → 0.
  - `furrowedBrows`: brows down 0.8 in every frame → 0.8 (±0.01); no face → `null`.
  - `sucking`: `jawOpen` = 0.3 + 0.2·sin(2π·2·t) for 5 s at 10 fps → ≥ 0.5; constant → < 0.1; a 0.2 Hz drift → < 0.3; faces in 4 of 10 frames → `null`.
  - `rooting`: yaw −20, +20, −20, +20 (each held 1 s) → ≥ 3; constant yaw → 0; ±5° jitter → 0.
- [ ] **Step 2:** Run `npm test -- src/sensors`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement the three files with the signatures above. Per-frame thresholds are the implementer's choice within the tests; name them as constants at the top of `face.ts`.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run typecheck`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(sensors): face-based sign scores for the stage 0 lab`.

### Task 2: Hand and body scores

**Files:**
- Create: `src/sensors/hands.ts`, `src/sensors/body.ts`
- Test: `src/sensors/hands.test.ts`, `src/sensors/body.test.ts`

**Interfaces:**
- Consumes: Task 1 types and geometry.
- Produces (`hands.ts`):
  - `handToMouth(frames): number | null`: share of face frames where any fingertip (4, 8, 12, 16, 20) is within 0.5 × `faceWidth` of `mouthCenter`; `null` when no face.
  - `eyeRubbing(frames): number | null`: share of face frames where a fingertip is within 0.4 × `faceWidth` of an eye centre and that hand's wrist moved at least 0.05 × `faceWidth` since the previous frame; `null` when no face.
  - `clenchedFists(frames): number | null`: share of detected hands whose fingertips 8, 12, 16, 20 lie, on average, within 0.8 × palm size (wrist 0 ↔ 9) of the palm centre (mean of 0, 5, 9, 13, 17); `null` when no hand in any frame.
- Produces (`body.ts`):
  - `legsDrawnUp(frames): number | null`: share of pose frames where shoulder–hip–knee (11-23-25 or 12-24-26) is under 110°; `null` when no pose.
  - `movement(frames, fps): number | null`: mean displacement per second of pose landmarks 11–28 between consecutive pose frames, divided by torso length (shoulder midpoint ↔ hip midpoint); `null` under 2 pose frames. Scores both `writhing` and `squirming`.

- [ ] **Step 1: Write the failing tests.**
  - `handToMouth`: a fingertip on the mouth in every frame → 1; hands far away → 0; face but no hands → 0; no face → `null`.
  - `eyeRubbing`: a hand at the eye moving each frame → ≥ 0.9; the same hand held still → 0.
  - `clenchedFists`: a closed hand → 1; an open, spread hand → 0; no hands anywhere → `null`.
  - `legsDrawnUp`: shoulder, hip, knee in a straight line → 0; knee folded to 60° → 1; no pose → `null`.
  - `movement`: identical pose frames → 0; a pose shifting each frame → > 0; the same motion with the body drawn twice as large → the same score (±1%); one pose frame → `null`.
- [ ] **Step 2:** Run `npm test -- src/sensors`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement both files with the signatures above.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run typecheck`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(sensors): hand and body sign scores`.

### Task 3: Cry scores and the segment scorer

**Files:**
- Create: `src/sensors/audio.ts`, `src/sensors/index.ts`
- Test: `src/sensors/audio.test.ts`, `src/sensors/index.test.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces (`audio.ts`):
  - `CRY_LEVEL = 0.2`
  - `cryPerSecond(windows: { timestampMs: number; score: number }[], durationSec: number): number[]`: per whole second, the highest "Baby cry, infant cry" score of the windows that start in it; seconds with no window get 0; length `ceil(durationSec)`.
  - `cryScore(perSecond: number[]): number | null`: share of seconds at or above `CRY_LEVEL`; `null` for an empty array.
  - `loudnessDb(samples: Float32Array, sampleRate: number): number[]`: RMS per whole second in dBFS, floored at −100.
- Produces (`index.ts`): re-exports the types; `scoreSegment(frames: Frame[], fps: number): SignScores`; `foundRates(frames: Frame[]): FoundRates` (share of frames with a face / at least one hand / a pose); `everyOther(frames: Frame[]): Frame[]` (keeps indexes 0, 2, 4…).

- [ ] **Step 1: Write the failing tests.**
  - `cryPerSecond`: windows at 0, 500, 975, 1950 ms with scores 0.1, 0.6, 0.3, 0.9 over 3 s → `[0.6, 0.9, 0]`.
  - `cryScore([0.1, 0.2, 0.5, 0])` → 0.5; `cryScore([])` → `null`.
  - `loudnessDb`: a full-scale sine for 1 s → −3 (±0.1); silence → −100; 2.5 s of samples → 2 values.
  - `scoreSegment` returns a key for every `SENSOR_SIGN_IDS` id, and `writhing` equals `squirming`; with no detections every value is `null`.
  - `foundRates` on 10 frames with faces in 4 → `face` 0.4; `everyOther` of 10 frames → 5 frames with `t` 0, 0.2, 0.4….
- [ ] **Step 2:** Run `npm test -- src/sensors`. Expected: FAIL.
- [ ] **Step 3:** Implement both files.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run typecheck`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(sensors): cry and loudness scores, segment scorer`.

### Task 4: Evaluation (cut-offs, rates, outcomes, agreement)

**Files:**
- Create: `lab/model.ts` (types only in this task), `lab/analysis/evaluate.ts`, `tsconfig.lab.json`
- Modify: `vite.config.ts` (Vitest `include` adds `'lab/**/*.test.ts'`), `tsconfig.json` (reference `tsconfig.lab.json`)
- Test: `lab/analysis/evaluate.test.ts`

**Interfaces:**
- Consumes: `SensorSignId`, `SignScores`, `FoundRates` from `src/sensors`.
- Produces (`lab/model.ts` types):
  - `type Source = 'own' | 'friend'`; `type AgeBand = '0-3' | '3-6' | '6-12'`; `type SignLabel = 'present' | 'absent' | 'cant-see'`; `type Labeller = 'A' | 'B'`
  - `interface LabelSet { signs: Record<SensorSignId, SignLabel>; crying: boolean }`
  - `interface Video { id: string; source: Source; ageBand: AgeBand; durationSec: number }` (`id` = SHA-256 hex of the file, kept only in the lab's IndexedDB)
  - `interface SegmentResult { scores: { 10: SignScores; 5: SignScores }; found: FoundRates; cry: number | null; loudnessDb: { median: number; max: number } | null; msPerFrame: { face: number; hands: number; pose: number } }`
  - `interface Segment { id?: number; videoId: string; startSec: number; lengthSec: number; adultInView: boolean; labels: Partial<Record<Labeller, LabelSet>>; result?: SegmentResult }`
- Produces (`evaluate.ts`):
  - `CAMERA = 0.75`, `CONFIRM = 0.6`, `MIN_SEGMENTS = 5`, `MIN_VIDEOS = 3`
  - `type Outcome = 'camera' | 'confirm' | 'ask' | 'not-enough-clips'`
  - `interface Case { videoId: string; present: boolean; score: number | null; crying: boolean; adultInView: boolean }`
  - `interface Rates { caught: number; quiet: number; present: number; absent: number }` (rates as shares, plus counts)
  - `judge(score: number | null, cutoff: number): boolean` (present iff `score !== null && score > cutoff`)
  - `learnCutoff(train: Case[]): number`: candidates are −∞, the midpoints between consecutive distinct non-null scores, and +∞; picks the one maximising (caught + quiet) / 2 on `train`; ties go to the higher cut-off.
  - `outcomeFor(r: Rates): Outcome` (bars only; the minimums are checked in `evaluateCases`)
  - `evaluateCases(cases: Case[]): { outcome: Outcome; main: Rates | null; cryingOnly: Rates | null; adultInView: Rates | null }`: main = baby-alone cases; each case (baby-alone or adult-in-view) is judged with the cut-off learned from the baby-alone cases of all other videos; `cryingOnly` = the main judgments restricted to crying cases; `main` is `null` and outcome `not-enough-clips` when the minimums fail.
  - `evaluateAll(segments: Segment[]): { sign: SensorSignId | 'crying'; fps: 10 | 5 | null; outcome: Outcome; main: Rates | null; cryingOnly: Rates | null; adultInView: Rates | null }[]`: builds cases from labeller A on segments that have a result; per sign and fps, skipping `cant-see`; one `crying` row (fps `null`, `cryingOnly` and `adultInView` `null`) from `result.cry` against `labels.A.crying`, its cases built with `adultInView: false` so every segment counts.
  - `agreement(segments: Segment[]): { sign: SensorSignId | 'crying'; agree: number; n: number }[]`: over segments labelled by both A and B; for signs, only where both labels are `present` or `absent`.

- [ ] **Step 1: Write the failing tests.**
  - `judge(null, -Infinity)` is false.
  - `learnCutoff`: present 0.8, 0.9 vs absent 0.1, 0.2 → 0.5; present 0.6, 0.9 vs absent 0.1, 0.7 → 0.8 (the tie with 0.35 goes high).
  - `outcomeFor`: (0.75, 0.75) camera; (0.74, 0.9) confirm; (0.6, 0.6) confirm; (0.59, 1) ask.
  - **Leave one video out:** V1: present 0.3, present 0.3; V2–V4: present 0.9 and absent 0.2 each; V5, V6: absent 0.1 each → main caught 0.6, quiet 1, outcome `confirm`. (Leaving out single segments would score V1 as caught; this pins the video rule.)
  - Minimums: 4 present → `not-enough-clips`; 5 present from 2 videos → `not-enough-clips`.
  - `adultInView` cases do not change `main`; an adult-in-view case is judged with the cut-off from the other videos' baby-alone cases.
  - `cryingOnly` counts only crying cases of the main judgments.
  - `evaluateAll` skips `cant-see`, ignores segments without a result, gives 23 rows (11 signs × 2 fps + crying).
  - `agreement`: A present / B present, A absent / B present, A present / B cant-see → `agree` 0.5, `n` 2.
- [ ] **Step 2:** Run `npm test -- lab`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Add `tsconfig.lab.json` (like `tsconfig.app.json`, `include: ["lab"]`, `types: ["vite/client"]`), reference it, extend the Vitest `include`, then implement `lab/model.ts` types and `evaluate.ts`.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run typecheck`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(lab): leave-one-video-out evaluation and the outcome rule`.

### Task 5: Lab data rules and the export

**Files:**
- Modify: `lab/model.ts` (functions)
- Create: `lab/analysis/export.ts`, `lab/db.ts`
- Test: `lab/model.test.ts`, `lab/analysis/export.test.ts`

**Interfaces:**
- Consumes: Task 4 types and `evaluateAll`, `agreement`.
- Produces (`model.ts`):
  - `SEGMENT_SEC = 10`, `MIN_SEGMENT_SEC = 8`
  - `makeSegment(video: Video, startSec: number, adultInView: boolean): Segment`: `lengthSec = min(10, durationSec − startSec)`; throws `RangeError` when `startSec < 0` or `lengthSec < 8`.
  - `class LabelsLockedError extends Error`
  - `applyLabels(segment: Segment, who: Labeller, labels: LabelSet): Segment`: returns a new segment; throws `LabelsLockedError` for A when `segment.result` exists, and for B when B's labels already exist.
  - `canRun(segment: Segment): boolean` (A's labels exist)
  - `pickForSecondLabeller(segments: Segment[], n = 10): Segment[]`: baby-alone segments with A's labels, one per video in order of first appearance, then a second round, until `n`.
- Produces (`export.ts`): `buildExport(videos: Video[], segments: Segment[], createdOn: string): ResultsExport`, where `ResultsExport = { version: 1; createdOn: string; segmentSec: 10; fps: [10, 5]; segments: { id: string; video: string; source: Source; ageBand: AgeBand; lengthSec: number; adultInView: boolean; labels: Partial<Record<Labeller, LabelSet>>; result: SegmentResult }[]; skipped: number; evaluation: ReturnType<typeof evaluateAll>; agreement: ReturnType<typeof agreement> }`. Videos are renamed `V01`, `V02`… and segments `S01`, `S02`… by first appearance; segments without a result are counted in `skipped`, not listed.
- Produces (`db.ts`): Dexie database `stage0-lab` with tables `videos` (key `id`) and `segments` (`++id, videoId`).

- [ ] **Step 1: Write the failing tests.**
  - `makeSegment`: a 30 s video at 5 s → length 10; at 21 s → length 9; at 23 s → `RangeError`; a 9 s video at 0 → length 9; a 7 s video → `RangeError`.
  - `applyLabels`: A can relabel before a result; A after a result → `LabelsLockedError`; B's second save → `LabelsLockedError`; the input segment is not mutated.
  - `pickForSecondLabeller`: 3 videos with 4, 1 and 2 eligible segments, n = 4 → one from each video, then the first video's second; adult-in-view and unlabelled segments are never picked.
  - `buildExport`: `JSON.stringify` of the result contains no video hash and no key named `name` or `file`; ids are `V01`/`S01` in order; one unscored segment → `skipped: 1`.
- [ ] **Step 2:** Run `npm test -- lab`. Expected: FAIL.
- [ ] **Step 3:** Implement the functions, `export.ts` and `db.ts`.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run typecheck`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(lab): segment rules, blind-label locks and the numbers-only export`.

### Task 6: Lab page setup and the MediaPipe runner

**Files:**
- Create: `vite.lab.config.ts`, `lab/index.html`, `lab/main.tsx`, `lab/index.css`, `scripts/lab-assets.mjs`, `lab/runner/clock.ts`, `lab/runner/adapt.ts`, `lab/runner/audio.ts`, `lab/runner/video.ts`, `lab/runner/mediapipe.ts`
- Modify: `package.json` (dependencies `@mediapipe/tasks-vision@1.5.0`, `@mediapipe/tasks-audio@1.5.0`; scripts `"lab": "vite --config vite.lab.config.ts"`, `"lab:assets": "node scripts/lab-assets.mjs"`), `tsconfig.node.json` (include `vite.lab.config.ts`), `.gitignore` (`lab/public/mediapipe/`)
- Test: `lab/runner/clock.test.ts`, `lab/runner/adapt.test.ts`, `lab/runner/audio.test.ts`

**Interfaces:**
- Consumes: `Frame`, `FaceFrame`, `yawFromMatrix` (Task 1); `cryPerSecond`, `cryScore`, `loudnessDb`, `scoreSegment`, `foundRates`, `everyOther` (Task 3); `Segment`, `SegmentResult` (Task 4).
- Produces:
  - `vite.lab.config.ts`: `root: 'lab'`, React and Tailwind plugins, `server.port: 5174`, `strictPort: true`. `vite.config.ts` does not mention it.
  - `scripts/lab-assets.mjs`: downloads `face_landmarker.task`, `hand_landmarker.task`, `pose_landmarker_lite.task`, `pose_landmarker_full.task` and `yamnet.tflite` from `storage.googleapis.com/mediapipe-models/…` (prefer the versioned `/1/` path over `latest`) into `lab/public/mediapipe/models/`, checks each against a SHA-256 pinned in the script (fails loudly on mismatch), and copies `node_modules/@mediapipe/tasks-vision/wasm` and `…/tasks-audio/wasm` to `lab/public/mediapipe/wasm-vision/` and `wasm-audio/`.
  - `clock.ts`: `createClock(): (frameMs: number) => number`, strictly increasing across calls even when `frameMs` restarts at 0.
  - `adapt.ts`: `toFrame(t: number, face: FaceLandmarkerResult, hands: HandLandmarkerResult, pose: PoseLandmarkerResult): Frame` (type-only imports from `@mediapipe/tasks-vision`).
  - `audio.ts`: `mixToMono(channels: Float32Array[], start: number, end: number): Float32Array` (clamped to the data); `decodeAudio(file: File): Promise<AudioBuffer | null>` (`null` when the browser cannot decode it or there is no sound).
  - `video.ts`: `openVideo(file: File): Promise<HTMLVideoElement>` rejecting with `VideoNotPlayableError` within 10 s; `framesAt(video, startSec, lengthSec, fps): AsyncGenerator<number>` (seeks to each time, yields the time after `seeked`).
  - `mediapipe.ts`: `interface Models { face: FaceLandmarker; hands: HandLandmarker; pose: PoseLandmarker; audio: AudioClassifier; delegate: 'GPU' | 'CPU'; close(): void }`; `createModels(pose: 'lite' | 'full'): Promise<Models>` (VIDEO running mode, 1 face with blendshapes and transformation matrix, 2 hands, 1 pose; GPU delegate, falling back to CPU), the Run screen uses `'full'`; `analyseSegment(models, file, video, segment): Promise<SegmentResult>` (10 fps frames → `toFrame` → `scoreSegment` at 10 and at 5 via `everyOther`; audio → YAMNet "Baby cry, infant cry" windows → `cryPerSecond` → `cryScore`; `loudnessDb` median and max; mean ms per frame per model).

- [ ] **Step 1: Write the failing tests.**
  - `createClock`: calls with 0, 100, 0, 50 return strictly increasing values.
  - `toFrame`: a face result with blendshape categories `jawOpen` 0.4 → `blendshapes.jawOpen` 0.4 and an identity matrix → `yawDeg` 0; an empty face result → `face: null`; two hands → `hands.length` 2; no pose → `pose: null`.
  - `mixToMono`: two channels [1, 1] and [0, 0] → [0.5, 0.5]; `end` beyond the data is clamped; an empty range → length 0.
- [ ] **Step 2:** Run `npm test -- lab/runner`. Expected: FAIL.
- [ ] **Step 3:** Install the packages, add the scripts, config, `.gitignore` line and the assets script. While a pin is empty the script prints the file's SHA-256 and exits non-zero. Run `npm run lab:assets`, pin the printed values, run it again. Expected: the second run verifies every file and exits 0; `git status` shows nothing under `lab/public/`.
- [ ] **Step 4:** Implement `clock.ts`, `adapt.ts`, `audio.ts`, `video.ts`, `mediapipe.ts`; `lab/main.tsx` renders a placeholder heading.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run typecheck && npm audit --audit-level=moderate --omit=dev`. Expected: all pass; audit finds 0.
- [ ] **Step 6:** Run `npm run lab` and open `http://localhost:5174/`. Expected: the heading shows and the console has no errors.
- [ ] **Step 7:** Commit `feat(lab): separate lab page, model assets script and MediaPipe runner`.

### Task 7: Lab screens

**Files:**
- Create: `lab/App.tsx`, `lab/screens/Videos.tsx`, `lab/screens/Label.tsx`, `lab/screens/Run.tsx`, `lab/screens/Report.tsx`, `lab/screens/SpeedCheck.tsx`, `lab/hash.ts`
- Modify: `lab/main.tsx`

**Interfaces:**
- Consumes: everything from Tasks 4–6.
- Produces: `hashFile(file: File): Promise<string>` (SHA-256 hex; throws `InsecureContextError` when `crypto.subtle` is missing). The screens:
  - **Who is labelling:** A or B, chosen at the top. B sees only the Label screen, only the segments from `pickForSecondLabeller`, never A's labels and never a score.
  - **Videos (A):** open a file (hashed; matched to a stored video if known), set source and age band, play it, add a segment at the current time with "adult in view". Files stay in memory for the session only.
  - **Label:** plays the segment on a loop; each sign present / absent / can't see, plus crying yes / no; save through `applyLabels`.
  - **Run (A):** analyses each segment where `canRun` is true, it has no result and its video is open; shows progress and the delegate used.
  - **Report (A):** per sign and fps: outcome, caught, quiet, counts, crying-only and adult-in-view rows; mean found rates per model; agreement; "Export results" downloads `buildExport` as `results.json` (loudness is in the export only).
  - **Speed check:** open a file, analyse its first 10 s with pose lite and with pose full, show ms per frame per model and the delegate. Never hashes or stores.
  - A video that cannot be decoded shows: "This browser can't open this video. Videos sent by WhatsApp usually work; iPhone originals (HEVC) may need converting first."

- [ ] **Step 1:** Implement `hash.ts` and the screens. Plain React and Tailwind; no app components or locale files.
- [ ] **Step 2:** Run `npm test && npm run lint && npm run typecheck`. Expected: all pass.
- [ ] **Step 3: Check by hand** at `http://localhost:5174/` with a short non-sensitive test clip that shows a face and hands (ask the owner for one if none is available; never a friend's clip):
  - add two segments, label them as A, run both, run one again (Review Focus 1); the Report and export work, and `results.json` has no file name or hash;
  - turning the head to one side moves `yawDeg` the expected way and does not flip sign at small angles (confirms the matrix layout);
  - a clip without sound runs, with crying `null`; a non-video file renamed `.mp4` shows the "can't open" message within 10 s (Review Focus 2);
  - as B, only the picked segments show, with no labels or scores;
  - open the lab with the computer's LAN address (`npm run lab -- --host`): the speed check works, and the labelling screens show the "use the computer" message (Review Focus 4).
- [ ] **Step 4:** Commit `feat(lab): labelling, run, report, export and speed-check screens`.

### Task 8: Consent note, docs and the production-build check

**Files:**
- Create: `docs/stage0/consent-he.md`
- Modify: `README.md` (a "Stage 0 lab" section: `npm run lab:assets`, `npm run lab`, `--host` for the phone, the privacy rules), `docs/ROADMAP.md` (first stage 0 item done, pointing to the lab; second item still open), `CLAUDE.md` (commands; `src/sensors/` is pure like the engine; `lab/` never ships)

- [ ] **Step 1:** Write `docs/stage0/consent-he.md` with this text:

  ```markdown
  # הסכמה לשימוש בסרטונים (שלב 0)

  היי,
  אני בונה אפליקציה שעוזרת להורים להבין למה תינוק בוכה. כדי לבדוק אם הטלפון יכול לזהות סימנים כמו פיהוק, יד לפה או רגליים לבטן, דרושים לי כמה סרטונים קצרים של תינוקות בוכים או מתבכיינים.

  אם תסכימו לשלוח לי סרטון אחד או כמה של התינוק שלכם:

  - רק אני ו[שם המתייג או המתייגת השנייה] נצפה בהם.
  - הסרטונים נשארים במחשב ובטלפון שלי. הם לא עולים לאינטרנט או לענן, ולא מועברים לאף אחד אחר.
  - נשמרים רק מספרים: אילו סימנים ראינו ומה המחשב מדד. בלי שמות, בלי פרטים מזהים ובלי תמונות.
  - אמחק את הסרטונים בסוף הבדיקה.
  - אפשר לחזור בכם בכל שלב, ואמחק אותם מיד.

  אם זה בסדר, אפשר פשוט לענות "מסכים" או "מסכימה". תודה!
  ```
- [ ] **Step 2:** Update README, ROADMAP and CLAUDE.md as listed.
- [ ] **Step 3: Production check.** Run `npm run build`. Expected: the same `precache` entry count as on `main` (13). Then search every file in `dist/` for the text `mediapipe`, ignoring case. Expected: no match.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run test:e2e && npm run lhci`. Expected: all pass (the app's e2e and Lighthouse are unchanged).
- [ ] **Step 5:** Commit `docs: stage 0 consent note, lab usage and roadmap`.
