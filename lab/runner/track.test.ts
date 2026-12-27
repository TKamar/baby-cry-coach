import type { FaceLandmarkerResult, HandLandmarkerResult, PoseLandmarkerResult } from '@mediapipe/tasks-vision'
import { describe, expect, it } from 'vitest'
import { trackSegment, type VisionTasks } from './track'

const noFace = { faceLandmarks: [], faceBlendshapes: [], facialTransformationMatrixes: [] } as unknown as FaceLandmarkerResult
const noHands = { landmarks: [] } as unknown as HandLandmarkerResult
const noPose = { landmarks: [] } as unknown as PoseLandmarkerResult
const video = {} as HTMLVideoElement

async function* seconds(...values: number[]) {
  yield* values
}

/** A factory of fake vision models that records which model instance saw which timestamps. */
function fakeVision(failAt?: number) {
  const made: { stamps: number[]; closed: boolean }[] = []
  const newVision = async (): Promise<VisionTasks> => {
    const record = { stamps: [] as number[], closed: false }
    made.push(record)
    return {
      face: {
        detectForVideo: (_: unknown, stamp: number) => {
          if (stamp === failAt) throw new Error('model failed')
          record.stamps.push(stamp)
          return noFace
        },
      },
      hands: { detectForVideo: () => noHands },
      pose: { detectForVideo: () => noPose },
      close: () => {
        record.closed = true
      },
    }
  }
  return { made, newVision }
}

describe('trackSegment', () => {
  it('gives every segment its own fresh models, so nothing tracked in one segment reaches the next', async () => {
    const { made, newVision } = fakeVision()
    await trackSegment(newVision, video, 0, seconds(0, 0.1))
    await trackSegment(newVision, video, 0, seconds(0, 0.1))
    expect(made).toEqual([
      { stamps: [0, 100], closed: true },
      { stamps: [0, 100], closed: true },
    ])
  })

  it('stamps frames in video milliseconds and returns them with seconds from the segment start', async () => {
    const { made, newVision } = fakeVision()
    const { frames } = await trackSegment(newVision, video, 11, seconds(0, 0.1, 0.2))
    expect(made[0].stamps).toEqual([11000, 11100, 11200])
    expect(frames.map((f) => f.t)).toEqual([0, 0.1, 0.2])
  })

  it('closes the models when a frame fails', async () => {
    const { made, newVision } = fakeVision(100)
    await expect(trackSegment(newVision, video, 0, seconds(0, 0.1))).rejects.toThrow('model failed')
    expect(made[0].closed).toBe(true)
  })
})
