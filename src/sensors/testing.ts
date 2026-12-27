// Test-only helpers that build sensor frames by hand. Not imported by app code.
import type { FaceFrame, Frame, Point } from './types'

const FACE_POINTS = 478

export type MouthShape = 'round' | 'closed'

export interface FaceOptions {
  yawDeg?: number
  mouth?: MouthShape
}

/**
 * A face with its landmarks centred at (0.5, 0.5), face width 0.4 (234 ↔ 454),
 * the mouth centre at (0.5, 0.65) and the eyes at (0.42, 0.45) and (0.58, 0.45).
 */
export function faceFrame(blendshapes: Record<string, number> = {}, options: FaceOptions = {}): FaceFrame {
  const landmarks: Point[] = Array.from({ length: FACE_POINTS }, () => ({ x: 0.5, y: 0.5 }))
  landmarks[234] = { x: 0.3, y: 0.5 }
  landmarks[454] = { x: 0.7, y: 0.5 }
  // Mouth corners 61 / 291, inner lips 13 (upper) / 14 (lower).
  landmarks[61] = { x: 0.45, y: 0.65 }
  landmarks[291] = { x: 0.55, y: 0.65 }
  const open = options.mouth === 'round' ? 0.05 : 0
  landmarks[13] = { x: 0.5, y: 0.65 - open }
  landmarks[14] = { x: 0.5, y: 0.65 + open }
  // Eye corners: 33 / 133 and 362 / 263.
  landmarks[33] = { x: 0.38, y: 0.45 }
  landmarks[133] = { x: 0.46, y: 0.45 }
  landmarks[362] = { x: 0.54, y: 0.45 }
  landmarks[263] = { x: 0.62, y: 0.45 }
  return { landmarks, blendshapes, yawDeg: options.yawDeg ?? 0 }
}

/**
 * 21 hand landmarks around `center` (the middle-finger knuckle, 9), palm size `size`
 * (wrist 0 ↔ 9). Open: fingertips spread far from the palm. Closed: fingertips curled into it.
 */
export function hand(center: Point, shape: 'open' | 'closed', size = 0.05): Point[] {
  const { x, y } = center
  const points: Point[] = Array.from({ length: 21 }, () => ({ x, y }))
  points[0] = { x, y: y + size }
  points[5] = { x: x - 0.6 * size, y }
  points[9] = { x, y }
  points[13] = { x: x + 0.3 * size, y }
  points[17] = { x: x + 0.6 * size, y }
  const tips: Record<number, [number, number]> =
    shape === 'open'
      ? { 4: [-1.2, 0], 8: [-0.6, -1.6], 12: [0, -1.8], 16: [0.3, -1.6], 20: [0.6, -1.4] }
      : { 4: [-0.3, 0.2], 8: [-0.2, 0.3], 12: [0, 0.3], 16: [0.2, 0.3], 20: [0.3, 0.2] }
  for (const [index, [dx, dy]] of Object.entries(tips)) points[Number(index)] = { x: x + dx * size, y: y + dy * size }
  return points
}

/** 33 pose landmarks: shoulders 11/12, hips 23/24, knees 25/26, ankles 27/28, scaled by `scale`. */
export function pose(knees: 'straight' | 'drawn-up' = 'straight', scale = 1, shiftX = 0): Point[] {
  const at = (px: number, py: number): Point => ({ x: px * scale + shiftX, y: py * scale })
  const points: Point[] = Array.from({ length: 33 }, () => at(0.5, 0.2))
  points[11] = at(0.45, 0.3)
  points[12] = at(0.55, 0.3)
  points[23] = at(0.45, 0.6)
  points[24] = at(0.55, 0.6)
  if (knees === 'straight') {
    points[25] = at(0.45, 0.8)
    points[26] = at(0.55, 0.8)
    points[27] = at(0.45, 0.95)
    points[28] = at(0.55, 0.95)
  } else {
    // Thigh at 60° from the torso line (shoulder–hip–knee = 60°).
    points[25] = at(0.45 + 0.2 * Math.sin(Math.PI / 3), 0.6 - 0.2 * Math.cos(Math.PI / 3))
    points[26] = at(0.55 + 0.2 * Math.sin(Math.PI / 3), 0.6 - 0.2 * Math.cos(Math.PI / 3))
    points[27] = at(0.6, 0.65)
    points[28] = at(0.7, 0.65)
  }
  return points
}

/** A copy of `points` in which the model reports the given landmarks as not visible (visibility 0.05). */
export function unseen(points: Point[], indexes: number[]): Point[] {
  return points.map((p, i) => (indexes.includes(i) ? { ...p, visibility: 0.05 } : p))
}

/** `count` frames at `fps`, built by `make(i, t)`. */
export function frames(count: number, fps: number, make: (i: number, t: number) => Partial<Frame>): Frame[] {
  return Array.from({ length: count }, (_, i) => {
    const t = i / fps
    return { t, face: null, hands: [], pose: null, ...make(i, t) }
  })
}
