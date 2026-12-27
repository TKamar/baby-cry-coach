# Stage 0: can the phone see the baby's signs?

**Status:** Approved by the owner (2026-12-24)
**From:** [product spec](../spec/product-spec.md), section "מנוע הזיהוי שרץ בטלפון"; [roadmap](../ROADMAP.md), stage 0.

## Why

The app scores a crying baby's likely need from context, the sound the parent picks, and body signs. Today the parent taps every sign. The spec plans for Google's free MediaPipe models to see some signs in an 8–15 second video, on the phone. Those models were trained on adults, so nobody knows whether they work on a crying baby.

Stage 0 finds out, sign by sign, before Stage 1 builds video capture. Its result is a decision per sign, not a feature:

- **camera:** the phone fills in the sign by itself;
- **confirm:** the phone pre-ticks the sign and the parent confirms or removes it;
- **ask:** the sign stays a tap question.

## Goals

- A test page (the "lab") that opens baby videos, lets the owner mark 10-second segments, label them, and run the models on them.
- A fair measurement of how often each sign's detector agrees with the owner's labels.
- A per-sign outcome by a fixed rule (below), written up in a short report.
- A speed measurement on the owner's phone, so Stage 1 knows what is realistic.
- Code that turns model output into sign scores, written so Stage 1 reuses it as is.

## Non-goals

- Changing the app. No new screen, no capture, no change to the engine, `signs.json` or the production security headers.
- Live camera or recording in the lab. It only opens existing files.
- Signs a landmark model cannot see (see "Not tested").
- The "unusual-sounding cry" (pain) flag. These clips carry no pain labels, so it cannot be measured here.
- Training any model.

## Anti-goals (a failure even if it works)

- Any video, frame or sound leaving the device: no upload, no cloud service, no analytics.
- Video files, file names or anything that identifies a family entering git.
- Results that look better than they are: cut-offs tuned on the same segment they judge, dropped segments where a model found nothing, labels made after seeing the scores.
- Presenting the outcome as medical validation. It is a first screen on 20–30 clips.

## Clips, consent and labels

**Source (owner's decision):** the owner's own clips plus friends' existing phone videos, about 20–30 videos with 1–3 segments each, each parent's consent first.

- **Consent:** a short Hebrew note the owner sends to friends (template in `docs/stage0/consent-he.md`, no names; a placeholder for the second labeller's name, which the owner fills in before sending). It says: watched only by the owner and the named second labeller, used only on the owner's computer and phone, never uploaded or shared with anyone else, deleted when Stage 0 ends, withdraw any time. The replies stay with the owner, outside the repo.
- **Which moments (my call):** segments where the baby is fussing or crying, the moments a parent would open the app. Calm segments are not collected.
- **Baby alone (my call):** Stage 1 will ask parents to film the baby alone, so the outcome is decided on segments where only the baby is in view. Segments with an adult's face, body or hands in view may still be labelled; they are marked "adult in view" and reported separately, because the models may track the adult instead.
- **Variety matters more than count:** each tested sign needs segments where it appears and segments where it does not, from different families. The owner aims for different babies, ages, angles and situations, and spreads segments across families and videos rather than taking many from one.
- **Video formats:** videos sent by WhatsApp are H.264 and open everywhere, but are compressed, so results may be slightly pessimistic. iPhone originals (HEVC `.mov`) may not open in Chrome on Windows; the lab says so clearly, and the owner converts them locally if needed.
- **Segments:** in each video the owner marks one or more 10-second segments (start time; fixed length). Each segment is one test case.
- **Per video (my call):** source (own or friend), the baby's age band (0–3, 3–6, 6–12 months), and a family code (F1, F2…; every video of one baby shares it, and all the owner's own clips are F1; owner's decision). Nothing else about the family.
- **Labels:** per segment and per tested sign, one of **present**, **absent** or **can't see** (the body part is out of view or hidden; my call). Plus "crying: yes or no" and "adult in view". **Labelling is blind:** the lab shows no scores for a segment until its labels are saved, and saved labels cannot change after its scores are shown.
- **Second labeller (owner's decision):** one more person, named in the consent note, labels about 10 baby-alone segments from different videos, on the owner's computer. They see neither the owner's labels nor any scores. The lab keeps their labels as a separate set, and the report shows, per sign, how often the two people agreed (among segments both could see). If people agree on a sign less than 75% of the time, the 75% bar for the model means little; the report says so, but the agreement does not change the sign's outcome (my call).

## What gets tested

Eleven signs from `src/content/signs.json`, plus the cry check. The measures are starting points; the builder may refine them. Every segment gets one number per sign, and the cut-off is learned (see "Scoring").

| Sign id | Model | What is measured | Segment score |
|---|---|---|---|
| `oval_mouth` | Face (blendshapes, lip landmarks) | mouth open and rounded: `jawOpen`, mouth height to width | share of frames with an open, rounded mouth |
| `yawning` | Face | wide-open jaw with eyes closing (`jawOpen`, `eyeBlink*`) | longest run of such frames, in seconds |
| `furrowed_brows` | Face | `browDownLeft/Right` | 90th percentile over the segment |
| `sucking` | Face | jaw and lip movement over time | strength of a 1–3 Hz rhythm |
| `rooting` | Face | head turn (yaw from the face transformation matrix) | number of side-to-side turns |
| `hand_to_mouth` | Hand + Face | fingertip distance to the mouth, relative to face size | share of frames with a hand at the mouth |
| `eye_rubbing` | Hand + Face | hand at an eye, and moving | share of frames with a moving hand at an eye |
| `clenched_fists` | Hand | fingertips close to the palm | share of hand frames with a closed hand |
| `legs_drawn_up` | Pose | hip–knee angle, knees toward the tummy | share of frames with knees drawn up |
| `writhing` | Pose | whole-body landmark movement | amount of movement |
| `squirming` | Pose | whole-body landmark movement | amount of movement |
| crying (not a sign) | YAMNet audio classifier | "Baby cry, infant cry" score per second; loudness | share of seconds above a level; loudness only reported |

**Not tested; these stay tap questions:** `tongue_to_palate` and `lip_smacking` (inside or too fine for the face model), `red_brows` and `red_wrinkled_face` (colour, which these models do not read), `staring` (a glassy look is not a landmark), `during_or_after_feed` (context), `repeating_sound` and `puffing_breath` (sound patterns YAMNet does not classify).

**Frame rate:** the spec plans 5 frames per second for older phones. Sucking may be faster than 5 fps can follow, so the lab analyses at 10 fps and the report shows each sign at both 10 and 5 fps (every other frame).

**Found rate:** for each model, the report shows the share of frames in which it found the baby at all. A low found rate is itself a key result.

## Scoring and the decision

For each sign (all my calls except the 75% and 60% bars, which are the owner's):

1. **Which segments count:** baby-alone segments, fussing and crying together, where the sign is labelled present or absent. "Can't see" segments do not count for that sign: the question is whether the model sees the sign when a person could. The report also shows crying-only and adult-in-view results; they do not change the outcome.
2. **Leave one family out (owner's decision):** for each segment, the cut-off is chosen from the segments of all other families (the one that maximises the average of the two rates below), and that cut-off judges this segment. Choosing it on the same baby, in the same home, light and angle, would flatter every sign, and leaving out only one video would not prevent that when a family sent several videos, as the owner's own clips will be.
3. **Caught rate:** of the segments labelled present, the share judged present. **Quiet rate:** of the segments labelled absent, the share judged absent.
4. A segment where the sign is visible to a person but the model found nothing counts as judged absent, which is what the app would do. It is never dropped.
5. **Outcome:**
   - **camera:** both rates at least 75%;
   - **confirm:** both rates at least 60%;
   - **ask:** anything lower;
   - **not enough clips:** fewer than 5 segments labelled present or fewer than 5 absent, or either group coming from fewer than 3 families. The sign stays a question and the report says it was not tested.
6. **The cry check** goes through the same rates and bars against "crying: yes or no", over all collected segments. Stage 1 decides how a result is used (for example, the app confirms crying and shows loudness only on "camera").

The rule is fixed before any labels exist; changing it after seeing results needs the owner's decision, recorded in the report. (Leaving out a family rather than a video was the owner's decision on 2026-12-27, before any clip was collected.)

## Phone speed check

The owner opens the lab on their phone over home Wi-Fi and runs one 10-second segment. The lab shows milliseconds per frame for each model and the total time. This is reported, not a pass or fail gate; Stage 1 uses it to choose frame rate and model sizes.

## Privacy and data

- Videos are opened from the device and never copied, uploaded or saved by the lab.
- The lab keeps labels and scores in its own browser storage, keyed by a SHA-256 of the file's contents, so reopening a file finds its labels. File names are never stored.
- **Export:** one JSON file with segments, videos and families renumbered (`S01`, `V01`, `F01`…), source, age band, labels, scores per sign at 10 and 5 fps, found rates and timing. No hashes, names, frames or sound. This file and the report are the only Stage 0 data that enter the repo.

## Approaches considered

- **A. A lab page in this repo, run on the owner's computer (chosen by the owner).** TypeScript, the same browser runtime the app will use, opens on the phone for the speed check, and its measuring code becomes Stage 1's. Costs a separate page setup and a model download script.
- **B. A Python notebook on the owner's computer.** Easiest for numbers and charts, same model files, but not the browser runtime the app uses, no phone timing, nothing reused in Stage 1, and labelling in a notebook is clumsy. Google Colab was ruled out: it would upload friends' videos to Google.
- **C. A hidden screen inside the app.** Ruled out: it ships research code to users and loosens the production security policy before any feature needs it, against [ADR 0002](../adr/0002-hosting-cloudflare-pages.md).

## How A is built (decided)

- **Separate page, never deployed:** `lab/` with its own `index.html` and `vite.lab.config.ts`, started with `npm run lab` (`npm run lab -- --host` for the phone). `vite.config.ts` does not reference it, so `npm run build`, the PWA precache and Cloudflare never include it, and `public/_headers` is unchanged. Stage 1 widens the CSP when the app itself loads the models.
- **Dependencies:** `@mediapipe/tasks-vision` and `@mediapipe/tasks-audio` 1.5.0 (Apache-2.0). The WASM runtime is served from the installed package, not a CDN.
- **Models:** a script downloads them from Google's model storage into `lab/public/mediapipe/models/` (git-ignored, with the WASM files beside it) and checks a SHA-256 pinned in the script. Face landmarker 3.6 MB, hand landmarker 7.5 MB, pose landmarker full 9.0 MB (lite 5.5 MB), YAMNet 3.9 MB.
- **`src/sensors/`:** pure functions from model output (blendshape maps, landmark arrays, YAMNet class scores) to per-frame measures and per-segment sign scores. No MediaPipe calls, no I/O, no React; plain input types of its own. Unit tests with hand-made landmark data. Stage 1 imports these.
- **Scoring code** (leave one family out, rates, outcome rule, the minimums): pure and unit-tested, in the lab.
- **Lab screen:** English only, for the owner; not part of the app's he/en strings (my call). React and Tailwind like the app.
- **Checks:** unit tests run in `npm test` (the Vitest include grows to cover the lab), `tsc -b` type-checks the lab, lint covers it. No e2e test for the lab: it is not shipped and needs real videos; it is checked by hand in the browser. CI does not download models.

## Deliverables

1. **PR 1, the lab:** this design, the plan, `src/sensors/`, the lab page (with the second labeller's blind labelling), the scoring, the model script, the consent template, README and ROADMAP updates. It can merge before any clip exists.
2. **The owner's part, outside the repo:** collect clips with consent, mark segments, label (both people), run, export, and delete the friends' videos afterwards.
3. **PR 2, the result:** `docs/stage0/results.json`, `docs/stage0/report.md` (outcome per sign, found rates, agreement between labellers, phone timing, caveats), and the per-sign outcomes in the ROADMAP and the spec. Stage 1's design starts from it.

## Left to the builder

- The exact per-frame formulas and smoothing behind each measure (the cut-off is learned anyway).
- The lab's screen layout and how segments are marked.
- Pose lite or full in the main run (the speed check times both).
- Storage details and the export file's exact shape, within the privacy rules above.
- The message shown when a video cannot be decoded.
- How the second labeller's segments are picked (spread across videos) and how the lab switches between the two labellers.
