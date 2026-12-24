import { angleDeg, distance, midpoint } from './geometry'
import type { Frame, Point } from './types'

/** Shoulder–hip–knee under this many degrees counts as legs drawn up (a starting value). */
export const DRAWN_UP_DEG = 110

const POSE = { leftShoulder: 11, rightShoulder: 12, leftHip: 23, rightHip: 24, leftKnee: 25, rightKnee: 26 } as const
/** Shoulders to ankles: the points whose movement counts. */
const BODY_POINTS = Array.from({ length: 18 }, (_, i) => 11 + i)

/** Share of pose frames with either knee drawn toward the tummy. Null when no pose. */
export function legsDrawnUp(frames: Frame[]): number | null {
  const poses = frames.flatMap((f) => (f.pose ? [f.pose] : []))
  if (poses.length === 0) return null
  const drawnUp = poses.filter(
    (p) =>
      angleDeg(p[POSE.leftShoulder], p[POSE.leftHip], p[POSE.leftKnee]) < DRAWN_UP_DEG ||
      angleDeg(p[POSE.rightShoulder], p[POSE.rightHip], p[POSE.rightKnee]) < DRAWN_UP_DEG,
  )
  return drawnUp.length / poses.length
}

function torsoLength(p: Point[]): number {
  return distance(midpoint(p[POSE.leftShoulder], p[POSE.rightShoulder]), midpoint(p[POSE.leftHip], p[POSE.rightHip]))
}

/**
 * How much the body moves: mean displacement per second of the shoulder-to-ankle points between
 * consecutive pose frames, in torso lengths. Scores both writhing and squirming. Null under 2 pose frames.
 */
export function movement(frames: Frame[], fps: number): number | null {
  const posed = frames.filter((f): f is Frame & { pose: Point[] } => f.pose !== null)
  if (posed.length < 2) return null
  let total = 0
  let pairs = 0
  for (let i = 1; i < posed.length; i++) {
    const before = posed[i - 1]
    const after = posed[i]
    const torso = torsoLength(after.pose)
    const seconds = after.t - before.t || 1 / fps
    if (torso === 0) continue
    const shift = BODY_POINTS.reduce((sum, j) => sum + distance(before.pose[j], after.pose[j]), 0) / BODY_POINTS.length
    total += shift / torso / seconds
    pairs++
  }
  return pairs === 0 ? null : total / pairs
}
