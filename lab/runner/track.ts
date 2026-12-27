import type { FaceLandmarker, HandLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision'
import type { Frame } from '../../src/sensors'
import { toFrame } from './adapt'

/** The three vision models for one segment. */
export interface VisionTasks {
  face: Pick<FaceLandmarker, 'detectForVideo'>
  hands: Pick<HandLandmarker, 'detectForVideo'>
  pose: Pick<PoseLandmarker, 'detectForVideo'>
  close(): void
}

export interface Tracked {
  frames: Frame[]
  msPerFrame: { face: number; hands: number; pose: number }
}

/**
 * Runs freshly made vision models over one segment's frames, then closes them. In VIDEO mode the
 * models track from frame to frame; fresh models per segment mean nothing from an earlier segment
 * or video shapes this one, as in the app, where every recording starts fresh. `times` are seconds
 * from the segment start; the models get video milliseconds, which only increase within a segment.
 */
export async function trackSegment(
  newVision: () => Promise<VisionTasks>,
  video: HTMLVideoElement,
  startSec: number,
  times: AsyncIterable<number>,
): Promise<Tracked> {
  const vision = await newVision()
  try {
    const frames: Frame[] = []
    const ms = { face: 0, hands: 0, pose: 0 }
    for await (const t of times) {
      const stamp = Math.round((startSec + t) * 1000)
      const t0 = performance.now()
      const face = vision.face.detectForVideo(video, stamp)
      const t1 = performance.now()
      const hands = vision.hands.detectForVideo(video, stamp)
      const t2 = performance.now()
      const pose = vision.pose.detectForVideo(video, stamp)
      const t3 = performance.now()
      ms.face += t1 - t0
      ms.hands += t2 - t1
      ms.pose += t3 - t2
      frames.push(toFrame(t, face, hands, pose))
    }
    const count = Math.max(1, frames.length)
    return { frames, msPerFrame: { face: ms.face / count, hands: ms.hands / count, pose: ms.pose / count } }
  } finally {
    vision.close()
  }
}
