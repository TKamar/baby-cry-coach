import { mouthAspect } from './geometry'
import type { FaceFrame, Frame } from './types'

// Starting values; the lab learns the cut-off on each segment score, not these.
/** `jawOpen` at or above this counts as an open mouth. */
export const OPEN_JAW = 0.3
/** Mouth height over width at or above this counts as rounded (an oval, not a stretched cry). */
export const ROUND_MOUTH = 0.5
/** `jawOpen` at or above this counts as a wide-open (yawning) jaw. */
export const WIDE_JAW = 0.5
/** Mean `eyeBlinkLeft/Right` at or above this counts as eyes closing. */
export const EYES_CLOSING = 0.5
/** Sucking rhythm band, in Hz. */
export const SUCK_LOW_HZ = 1
export const SUCK_HIGH_HZ = 3
/** A head turn of at least this many degrees counts as a swing. */
export const SWING_DEG = 15

const blend = (face: FaceFrame, name: string) => face.blendshapes[name] ?? 0

function faces(frames: Frame[]): FaceFrame[] {
  return frames.flatMap((f) => (f.face ? [f.face] : []))
}

function shareOf<T>(items: T[], test: (item: T) => boolean): number | null {
  if (items.length === 0) return null
  return items.filter(test).length / items.length
}

/** Share of face frames with an open, rounded mouth. */
export function ovalMouth(frames: Frame[]): number | null {
  return shareOf(faces(frames), (f) => blend(f, 'jawOpen') >= OPEN_JAW && mouthAspect(f) >= ROUND_MOUTH)
}

/** Longest run, in seconds, of frames with a wide-open jaw and closing eyes. */
export function yawning(frames: Frame[], fps: number): number | null {
  if (faces(frames).length === 0) return null
  let longest = 0
  let run = 0
  for (const { face } of frames) {
    const yawn =
      face !== null &&
      blend(face, 'jawOpen') >= WIDE_JAW &&
      (blend(face, 'eyeBlinkLeft') + blend(face, 'eyeBlinkRight')) / 2 >= EYES_CLOSING
    run = yawn ? run + 1 : 0
    longest = Math.max(longest, run)
  }
  return longest / fps
}

/** 90th percentile of the brows pulled down (mean of left and right). */
export function furrowedBrows(frames: Frame[]): number | null {
  const values = faces(frames).map((f) => (blend(f, 'browDownLeft') + blend(f, 'browDownRight')) / 2)
  return values.length === 0 ? null : percentile(values, 0.9)
}

/**
 * Share of the jaw signal's power (mean removed) in the sucking band, 1 Hz to min(3, fps/2) Hz.
 * Face frames are treated as evenly spaced. Null when faces are found in under half the frames.
 */
export function sucking(frames: Frame[], fps: number): number | null {
  const jaw = faces(frames).map((f) => blend(f, 'jawOpen'))
  if (jaw.length === 0 || jaw.length < frames.length / 2) return null
  const mean = jaw.reduce((a, b) => a + b, 0) / jaw.length
  const signal = jaw.map((v) => v - mean)
  const n = signal.length
  const high = Math.min(SUCK_HIGH_HZ, fps / 2)
  let total = 0
  let band = 0
  for (let k = 1; k <= Math.floor(n / 2); k++) {
    let re = 0
    let im = 0
    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * k * i) / n
      re += signal[i] * Math.cos(angle)
      im -= signal[i] * Math.sin(angle)
    }
    const power = re * re + im * im
    const hz = (k * fps) / n
    total += power
    if (hz >= SUCK_LOW_HZ && hz <= high) band += power
  }
  return total < 1e-12 ? 0 : band / total
}

/** Number of head swings of at least SWING_DEG; smaller wobbles do not end a swing. */
export function rooting(frames: Frame[]): number | null {
  const yaws = faces(frames).map((f) => f.yawDeg)
  if (yaws.length === 0) return null
  let pivot = yaws[0]
  let extreme = yaws[0]
  let direction = 0
  let swings = 0
  for (const yaw of yaws) {
    if (direction === 0) {
      if (Math.abs(yaw - pivot) >= SWING_DEG) {
        direction = Math.sign(yaw - pivot)
        extreme = yaw
      }
    } else if ((yaw - extreme) * direction > 0) {
      extreme = yaw
    } else if (Math.abs(extreme - yaw) >= SWING_DEG) {
      swings++
      pivot = extreme
      extreme = yaw
      direction = -direction
    }
  }
  // The swing still in progress already passed the threshold.
  return direction === 0 ? swings : swings + 1
}

/** Linear-interpolated percentile, p in 0–1. */
export function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  const index = (sorted.length - 1) * p
  const low = Math.floor(index)
  const high = Math.ceil(index)
  return sorted[low] + (sorted[high] - sorted[low]) * (index - low)
}
