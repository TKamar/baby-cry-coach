import { angleDeg, distance, midpoint } from './geometry'
import { percentile } from './face'
import type { Frame, Point } from './types'

/** Shoulder–hip–knee under this many degrees counts as legs drawn up (a starting value). */
export const DRAWN_UP_DEG = 110

const POSE = { leftShoulder: 11, rightShoulder: 12, leftHip: 23, rightHip: 24, leftKnee: 25, rightKnee: 26 } as const
/**
 * The limb points whose movement counts: shoulders, elbows, wrists (11–16), hips, knees, ankles
 * (23–28). The body model's finger points (17–22) are rough and jitter; the hand model measures hands.
 */
const LIMB_POINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
const TORSO = [POSE.leftShoulder, POSE.rightShoulder, POSE.leftHip, POSE.rightHip]
const SIDES = [
  [POSE.leftShoulder, POSE.leftHip, POSE.leftKnee],
  [POSE.rightShoulder, POSE.rightHip, POSE.rightKnee],
] as const

/** A pose landmark at or above this visibility counts as seen; below it the model only guessed where it is. */
export const VISIBLE = 0.5

/** Seen by the model. A point without a visibility value (face and hand landmarks) counts as seen. */
export const isVisible = (p: Point): boolean => p.visibility === undefined || p.visibility >= VISIBLE

/** The body was found: both shoulders and both hips are visible. */
export const torsoVisible = (pose: Point[]): boolean => TORSO.every((i) => isVisible(pose[i]))

/**
 * Share of pose frames with a knee drawn toward the tummy, counting only sides whose shoulder, hip
 * and knee are visible; frames with no such side are left out. Null when no frame has one.
 */
export function legsDrawnUp(frames: Frame[]): number | null {
  let counted = 0
  let drawnUp = 0
  for (const { pose: p } of frames) {
    if (!p) continue
    const sides = SIDES.filter((side) => side.every((i) => isVisible(p[i])))
    if (sides.length === 0) continue
    counted++
    if (sides.some(([shoulder, hip, knee]) => angleDeg(p[shoulder], p[hip], p[knee]) < DRAWN_UP_DEG)) drawnUp++
  }
  return counted === 0 ? null : drawnUp / counted
}

function torsoLength(p: Point[]): number {
  return distance(midpoint(p[POSE.leftShoulder], p[POSE.rightShoulder]), midpoint(p[POSE.leftHip], p[POSE.rightHip]))
}

/**
 * How much the body moves, in torso lengths per second: for each two consecutive frames with a
 * visible torso, the median displacement of the limb points visible in both (a median, so one
 * jittery point cannot raise it), then the mean over the pairs. Scores both writhing and squirming.
 * Null when no such pair of frames.
 */
export function movement(frames: Frame[], fps: number): number | null {
  const posed = frames.filter((f): f is Frame & { pose: Point[] } => f.pose !== null && torsoVisible(f.pose))
  let total = 0
  let pairs = 0
  for (let i = 1; i < posed.length; i++) {
    const before = posed[i - 1]
    const after = posed[i]
    const torso = torsoLength(after.pose)
    const seconds = after.t - before.t || 1 / fps
    const seen = LIMB_POINTS.filter((j) => isVisible(before.pose[j]) && isVisible(after.pose[j]))
    if (torso === 0 || seen.length === 0) continue
    const shift = percentile(
      seen.map((j) => distance(before.pose[j], after.pose[j])),
      0.5,
    )
    total += shift / torso / seconds
    pairs++
  }
  return pairs === 0 ? null : total / pairs
}
