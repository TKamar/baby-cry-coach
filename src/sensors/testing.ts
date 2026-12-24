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

/** `count` frames at `fps`, built by `make(i, t)`. */
export function frames(count: number, fps: number, make: (i: number, t: number) => Partial<Frame>): Frame[] {
  return Array.from({ length: count }, (_, i) => {
    const t = i / fps
    return { t, face: null, hands: [], pose: null, ...make(i, t) }
  })
}
