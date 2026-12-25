import type { FaceLandmarkerResult, HandLandmarkerResult, NormalizedLandmark, PoseLandmarkerResult } from '@mediapipe/tasks-vision'
import type { FaceFrame, Frame, Point } from '../../src/sensors'
import { yawFromMatrix } from '../../src/sensors/geometry'

const toPoints = (landmarks: NormalizedLandmark[]): Point[] =>
  landmarks.map(({ x, y, z, visibility }) => ({ x, y, z, visibility }))

function toFace(result: FaceLandmarkerResult): FaceFrame | null {
  const landmarks = result.faceLandmarks[0]
  if (!landmarks) return null
  const categories = result.faceBlendshapes[0]?.categories ?? []
  const matrix = result.facialTransformationMatrixes?.[0]
  return {
    landmarks: toPoints(landmarks),
    blendshapes: Object.fromEntries(categories.map((c) => [c.categoryName, c.score])),
    yawDeg: matrix ? yawFromMatrix(matrix.data) : 0,
  }
}

/** One video frame's model output as the plain `Frame` the sign scorers read. `t` is seconds from the segment start. */
export function toFrame(t: number, face: FaceLandmarkerResult, hands: HandLandmarkerResult, pose: PoseLandmarkerResult): Frame {
  const body = pose.landmarks[0]
  return {
    t,
    face: toFace(face),
    hands: hands.landmarks.map(toPoints),
    pose: body ? toPoints(body) : null,
  }
}
