// Runs MediaPipe in the browser, on the owner's computer or phone. Model and WASM files come
// from the lab's own dev server (lab/public/mediapipe, filled by `npm run lab:assets`); no
// video, frame or sound leaves the device.
import { AudioClassifier, FilesetResolver as AudioFiles } from '@mediapipe/tasks-audio'
import { FaceLandmarker, FilesetResolver, HandLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision'
import { cryPerSecond, cryScore, everyOther, foundRates, loudnessDb, scoreSegment, type Frame } from '../../src/sensors'
import { percentile } from '../../src/sensors/face'
import type { Segment, SegmentResult } from '../model'
import { mixToMono, decodeAudio } from './audio'
import { createClock } from './clock'
import { toFrame } from './adapt'
import { framesAt } from './video'

const ASSETS = '/mediapipe'
/** Frames analysed per second; 5 fps comes from every other frame. */
export const FPS = 10
/** The YAMNet (AudioSet) class the cry check reads. */
export const CRY_CLASS = 'Baby cry, infant cry'

export type Delegate = 'GPU' | 'CPU'
export type PoseSize = 'lite' | 'full'

export interface Models {
  face: FaceLandmarker
  hands: HandLandmarker
  pose: PoseLandmarker
  audio: AudioClassifier
  delegate: Delegate
  poseSize: PoseSize
  /** Shared by the three vision models: VIDEO mode needs increasing timestamps across segments. */
  clock: (frameMs: number) => number
  close(): void
}

async function build(delegate: Delegate, poseSize: PoseSize): Promise<Models> {
  const vision = await FilesetResolver.forVisionTasks(`${ASSETS}/wasm-vision`)
  const sound = await AudioFiles.forAudioTasks(`${ASSETS}/wasm-audio`)
  const model = (file: string) => ({ modelAssetPath: `${ASSETS}/models/${file}`, delegate })
  const created: { close(): void }[] = []
  const keep = <T extends { close(): void }>(task: T) => {
    created.push(task)
    return task
  }
  try {
    const face = keep(
      await FaceLandmarker.createFromOptions(vision, {
        baseOptions: model('face_landmarker.task'),
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      }),
    )
    const hands = keep(
      await HandLandmarker.createFromOptions(vision, { baseOptions: model('hand_landmarker.task'), runningMode: 'VIDEO', numHands: 2 }),
    )
    const pose = keep(
      await PoseLandmarker.createFromOptions(vision, {
        baseOptions: model(`pose_landmarker_${poseSize}.task`),
        runningMode: 'VIDEO',
        numPoses: 1,
      }),
    )
    const audio = keep(
      await AudioClassifier.createFromOptions(sound, {
        baseOptions: { modelAssetPath: `${ASSETS}/models/yamnet.tflite` },
        categoryAllowlist: [CRY_CLASS],
        maxResults: 1,
        scoreThreshold: 0,
      }),
    )
    return { face, hands, pose, audio, delegate, poseSize, clock: createClock(), close: () => created.forEach((t) => t.close()) }
  } catch (error) {
    created.forEach((t) => t.close())
    throw error
  }
}

/** The face, hand, pose and cry models, on the GPU when the browser allows it, otherwise on the CPU. */
export async function createModels(poseSize: PoseSize): Promise<Models> {
  try {
    return await build('GPU', poseSize)
  } catch {
    return await build('CPU', poseSize)
  }
}

async function segmentSound(models: Models, file: File, segment: Segment) {
  const audio = await decodeAudio(file)
  if (!audio) return null
  const rate = audio.sampleRate
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i))
  const samples = mixToMono(channels, segment.startSec * rate, (segment.startSec + segment.lengthSec) * rate)
  if (samples.length === 0) return null
  const windows = models.audio.classify(samples, rate).map((r) => ({
    timestampMs: r.timestampMs ?? 0,
    score: r.classifications[0]?.categories.find((c) => c.categoryName === CRY_CLASS)?.score ?? 0,
  }))
  const loudness = loudnessDb(samples, rate)
  return {
    cry: cryScore(cryPerSecond(windows, segment.lengthSec)),
    loudnessDb: loudness.length === 0 ? null : { median: percentile(loudness, 0.5), max: Math.max(...loudness) },
  }
}

/** Runs every model over one segment and scores it. */
export async function analyseSegment(models: Models, file: File, video: HTMLVideoElement, segment: Segment): Promise<SegmentResult> {
  const frames: Frame[] = []
  const ms = { face: 0, hands: 0, pose: 0 }
  for await (const t of framesAt(video, segment.startSec, segment.lengthSec, FPS)) {
    const stamp = models.clock(Math.round((segment.startSec + t) * 1000))
    const t0 = performance.now()
    const face = models.face.detectForVideo(video, stamp)
    const t1 = performance.now()
    const hands = models.hands.detectForVideo(video, stamp)
    const t2 = performance.now()
    const pose = models.pose.detectForVideo(video, stamp)
    const t3 = performance.now()
    ms.face += t1 - t0
    ms.hands += t2 - t1
    ms.pose += t3 - t2
    frames.push(toFrame(t, face, hands, pose))
  }
  const count = Math.max(1, frames.length)
  const sound = await segmentSound(models, file, segment)
  return {
    scores: { 10: scoreSegment(frames, FPS), 5: scoreSegment(everyOther(frames), FPS / 2) },
    found: foundRates(frames),
    cry: sound?.cry ?? null,
    loudnessDb: sound?.loudnessDb ?? null,
    msPerFrame: { face: ms.face / count, hands: ms.hands / count, pose: ms.pose / count },
  }
}
