/** A second whose "Baby cry, infant cry" score reaches this counts as crying (a starting value). */
export const CRY_LEVEL = 0.2
/** The quietest loudness reported, in dBFS (silence would be −∞). */
export const SILENCE_DB = -100

/** One classifier window: when it starts and its "Baby cry, infant cry" score. */
export interface CryWindow {
  timestampMs: number
  score: number
}

/** Per whole second, the highest score of the windows that start in it; 0 where none does. */
export function cryPerSecond(windows: CryWindow[], durationSec: number): number[] {
  const seconds = new Array<number>(Math.ceil(durationSec)).fill(0)
  for (const { timestampMs, score } of windows) {
    const second = Math.floor(timestampMs / 1000)
    if (second >= 0 && second < seconds.length) seconds[second] = Math.max(seconds[second], score)
  }
  return seconds
}

/** Share of seconds at or above CRY_LEVEL. Null when there is no sound to judge. */
export function cryScore(perSecond: number[]): number | null {
  if (perSecond.length === 0) return null
  return perSecond.filter((s) => s >= CRY_LEVEL).length / perSecond.length
}

/** Loudness of each whole second, as RMS in dBFS, floored at SILENCE_DB. */
export function loudnessDb(samples: Float32Array, sampleRate: number): number[] {
  const seconds = Math.floor(samples.length / sampleRate)
  return Array.from({ length: seconds }, (_, s) => {
    let sum = 0
    for (let i = s * sampleRate; i < (s + 1) * sampleRate; i++) sum += samples[i] * samples[i]
    const rms = Math.sqrt(sum / sampleRate)
    return rms === 0 ? SILENCE_DB : Math.max(SILENCE_DB, 20 * Math.log10(rms))
  })
}
