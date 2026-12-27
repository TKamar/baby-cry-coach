// Input and output types of the sign scorers. Plain data: no MediaPipe types, so this
// module stays pure (like src/engine) and the lab or the app adapts model output to it.

/** A landmark in normalised image coordinates (0–1). */
export interface Point {
  x: number
  y: number
  z?: number
  /** Pose landmarks only: how likely the point is visible (0–1). */
  visibility?: number
}

export interface FaceFrame {
  /** The 478 face-mesh landmarks. */
  landmarks: Point[]
  /** Blendshape scores by name, e.g. `jawOpen`, `browDownLeft` (0–1). */
  blendshapes: Record<string, number>
  /** Head turn to the side, in degrees. */
  yawDeg: number
}

/** What the models found in one video frame. */
export interface Frame {
  /** Seconds from the start of the segment. */
  t: number
  face: FaceFrame | null
  /** Each hand has 21 landmarks. */
  hands: Point[][]
  /** The 33 pose landmarks, or null when no body was found. */
  pose: Point[] | null
}

/** The signs from src/content/signs.json that a camera model can measure. */
export const SENSOR_SIGN_IDS = [
  'oval_mouth',
  'yawning',
  'furrowed_brows',
  'sucking',
  'rooting',
  'hand_to_mouth',
  'eye_rubbing',
  'clenched_fists',
  'legs_drawn_up',
  'writhing',
  'squirming',
] as const
export type SensorSignId = (typeof SENSOR_SIGN_IDS)[number]

/** One score per sign for a segment; null when the model never found what the sign needs. */
export type SignScores = Record<SensorSignId, number | null>

/** Share of frames (0–1) in which each model found the baby. */
export interface FoundRates {
  face: number
  hands: number
  pose: number
}
