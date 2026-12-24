import type { FaceFrame, Point } from './types'

// Face-mesh landmark indices (MediaPipe canonical face model).
export const FACE = {
  upperInnerLip: 13,
  lowerInnerLip: 14,
  mouthCornerRight: 61,
  mouthCornerLeft: 291,
  rightEyeOuter: 33,
  rightEyeInner: 133,
  leftEyeInner: 362,
  leftEyeOuter: 263,
  rightCheek: 234,
  leftCheek: 454,
} as const

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/** The angle a–vertex–c in degrees (0–180). */
export function angleDeg(a: Point, vertex: Point, c: Point): number {
  const v1 = { x: a.x - vertex.x, y: a.y - vertex.y }
  const v2 = { x: c.x - vertex.x, y: c.y - vertex.y }
  const lengths = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y)
  if (lengths === 0) return 0
  const cos = Math.min(1, Math.max(-1, (v1.x * v2.x + v1.y * v2.y) / lengths))
  return (Math.acos(cos) * 180) / Math.PI
}

/**
 * Head yaw in degrees from MediaPipe's facial transformation matrix (`Matrix.data`, 4×4).
 * Assumes column-major order: element (row r, column c) is `m[c * 4 + r]`.
 */
export function yawFromMatrix(m: number[]): number {
  const r02 = m[8]
  const r22 = m[10]
  return (Math.atan2(r02, r22) * 180) / Math.PI
}

export function mouthCenter(face: FaceFrame): Point {
  return midpoint(face.landmarks[FACE.upperInnerLip], face.landmarks[FACE.lowerInnerLip])
}

/** The centres of the right and left eye (the baby's own right and left). */
export function eyeCenters(face: FaceFrame): [Point, Point] {
  const l = face.landmarks
  return [midpoint(l[FACE.rightEyeOuter], l[FACE.rightEyeInner]), midpoint(l[FACE.leftEyeInner], l[FACE.leftEyeOuter])]
}

export function faceWidth(face: FaceFrame): number {
  return distance(face.landmarks[FACE.rightCheek], face.landmarks[FACE.leftCheek])
}

/** Mouth opening height over mouth width: about 0 when closed, near 1 for a round open mouth. */
export function mouthAspect(face: FaceFrame): number {
  const l = face.landmarks
  const width = distance(l[FACE.mouthCornerRight], l[FACE.mouthCornerLeft])
  return width === 0 ? 0 : distance(l[FACE.upperInnerLip], l[FACE.lowerInnerLip]) / width
}
