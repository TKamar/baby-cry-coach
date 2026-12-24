import { distance, eyeCenters, faceWidth, mouthCenter } from './geometry'
import type { FaceFrame, Frame, Point } from './types'

// Starting values, relative to the face width or the palm size; the lab learns the cut-off.
/** A fingertip within this many face widths of the mouth centre counts as "at the mouth". */
export const AT_MOUTH = 0.5
/** A fingertip within this many face widths of an eye centre counts as "at the eye". */
export const AT_EYE = 0.4
/** A wrist that moved at least this many face widths since the last frame counts as moving. */
export const MOVING = 0.05
/** Fingertips within this many palm sizes of the palm centre, on average, count as a closed hand. */
export const CLOSED_HAND = 0.8

const FINGERTIPS = [4, 8, 12, 16, 20]
const WRIST = 0
const PALM = [0, 5, 9, 13, 17]

function nearAny(hand: Point[], target: Point, within: number): boolean {
  return FINGERTIPS.some((i) => distance(hand[i], target) <= within)
}

/** Share of face frames where any fingertip is near the mouth. Null when no face. */
export function handToMouth(frames: Frame[]): number | null {
  const withFace = frames.filter((f): f is Frame & { face: FaceFrame } => f.face !== null)
  if (withFace.length === 0) return null
  const hits = withFace.filter(({ face, hands }) => {
    const mouth = mouthCenter(face)
    const within = AT_MOUTH * faceWidth(face)
    return hands.some((h) => nearAny(h, mouth, within))
  })
  return hits.length / withFace.length
}

/** Share of face frames where a moving hand has a fingertip at an eye. Null when no face. */
export function eyeRubbing(frames: Frame[]): number | null {
  let faces = 0
  let hits = 0
  let previousWrists: Point[] = []
  for (const { face, hands } of frames) {
    const wrists = hands.map((h) => h[WRIST])
    if (face !== null) {
      faces++
      const width = faceWidth(face)
      const eyes = eyeCenters(face)
      const rubbing = hands.some((h) => {
        const atEye = eyes.some((eye) => nearAny(h, eye, AT_EYE * width))
        const moved = previousWrists.length > 0 && Math.min(...previousWrists.map((w) => distance(w, h[WRIST]))) >= MOVING * width
        return atEye && moved
      })
      if (rubbing) hits++
    }
    previousWrists = wrists
  }
  return faces === 0 ? null : hits / faces
}

/** Share of detected hands whose fingertips are curled into the palm. Null when no hand at all. */
export function clenchedFists(frames: Frame[]): number | null {
  const hands = frames.flatMap((f) => f.hands)
  if (hands.length === 0) return null
  const closed = hands.filter((h) => {
    const centre = {
      x: PALM.reduce((sum, i) => sum + h[i].x, 0) / PALM.length,
      y: PALM.reduce((sum, i) => sum + h[i].y, 0) / PALM.length,
    }
    const palmSize = distance(h[WRIST], h[9])
    const tips = [8, 12, 16, 20]
    const meanTip = tips.reduce((sum, i) => sum + distance(h[i], centre), 0) / tips.length
    return palmSize > 0 && meanTip <= CLOSED_HAND * palmSize
  })
  return closed.length / hands.length
}
