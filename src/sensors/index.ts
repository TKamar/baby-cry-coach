// Sign scores from on-device model output. Pure: no MediaPipe runtime, I/O, React or DB.
import { legsDrawnUp, movement, torsoVisible } from './body'
import { furrowedBrows, ovalMouth, rooting, sucking, yawning } from './face'
import { clenchedFists, eyeRubbing, handToMouth } from './hands'
import type { FoundRates, Frame, SignScores } from './types'

export * from './types'
export { cryPerSecond, cryScore, loudnessDb, CRY_LEVEL, type CryWindow } from './audio'

/** One score per sensor sign for a segment's frames. */
export function scoreSegment(frames: Frame[], fps: number): SignScores {
  const moving = movement(frames, fps)
  return {
    oval_mouth: ovalMouth(frames),
    yawning: yawning(frames, fps),
    furrowed_brows: furrowedBrows(frames),
    sucking: sucking(frames, fps),
    rooting: rooting(frames),
    hand_to_mouth: handToMouth(frames),
    eye_rubbing: eyeRubbing(frames),
    clenched_fists: clenchedFists(frames),
    legs_drawn_up: legsDrawnUp(frames),
    writhing: moving,
    squirming: moving,
  }
}

/** Share of frames with a face, with at least one hand, and with a body whose shoulders and hips are visible. */
export function foundRates(frames: Frame[]): FoundRates {
  const share = (test: (f: Frame) => boolean) => (frames.length === 0 ? 0 : frames.filter(test).length / frames.length)
  return {
    face: share((f) => f.face !== null),
    hands: share((f) => f.hands.length > 0),
    pose: share((f) => f.pose !== null && torsoVisible(f.pose)),
  }
}

/** Every other frame (indexes 0, 2, 4…): 10 fps becomes 5 fps. */
export function everyOther(frames: Frame[]): Frame[] {
  return frames.filter((_, i) => i % 2 === 0)
}
