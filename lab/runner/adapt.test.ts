import type { FaceLandmarkerResult, HandLandmarkerResult, PoseLandmarkerResult } from '@mediapipe/tasks-vision'
import { describe, expect, it } from 'vitest'
import { toFrame } from './adapt'

const point = { x: 0.5, y: 0.5, z: 0, visibility: 1 }
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

const face = (found: boolean) =>
  ({
    faceLandmarks: found ? [Array.from({ length: 478 }, () => point)] : [],
    faceBlendshapes: found
      ? [{ headIndex: 0, headName: '', categories: [{ index: 0, score: 0.4, categoryName: 'jawOpen', displayName: '' }] }]
      : [],
    facialTransformationMatrixes: found ? [{ rows: 4, columns: 4, data: IDENTITY }] : [],
  }) as unknown as FaceLandmarkerResult

const hands = (count: number) =>
  ({
    landmarks: Array.from({ length: count }, () => Array.from({ length: 21 }, () => point)),
    worldLandmarks: [],
    handedness: [],
    handednesses: [],
  }) as unknown as HandLandmarkerResult

const pose = (found: boolean) =>
  ({ landmarks: found ? [Array.from({ length: 33 }, () => point)] : [], worldLandmarks: [] }) as unknown as PoseLandmarkerResult

describe('toFrame', () => {
  it('copies the face landmarks, blendshapes by name and the head yaw', () => {
    const frame = toFrame(0.3, face(true), hands(0), pose(false))
    expect(frame.t).toBe(0.3)
    expect(frame.face?.blendshapes.jawOpen).toBe(0.4)
    expect(frame.face?.landmarks).toHaveLength(478)
    expect(frame.face?.yawDeg).toBeCloseTo(0)
  })

  it('maps missing detections to null or an empty list', () => {
    const frame = toFrame(0, face(false), hands(2), pose(false))
    expect(frame.face).toBeNull()
    expect(frame.hands).toHaveLength(2)
    expect(frame.pose).toBeNull()
  })

  it('keeps the pose when one is found', () => {
    expect(toFrame(0, face(false), hands(0), pose(true)).pose).toHaveLength(33)
  })
})
