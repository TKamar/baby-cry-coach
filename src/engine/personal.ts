import tuning from '../content/tuning.json'
import type { NeedId } from './types'

/** One answer to "did it help?". `helped` is the need that helped, or null when nothing did. */
export interface Feedback {
  /** The main need the app suggested. */
  predicted: NeedId
  helped: NeedId | null
}

const { up, down, min, max, window } = tuning.personal

/**
 * Per-baby weight multipliers, recomputed from the feedback history (oldest first).
 * Pure and deterministic, so deleting sessions simply "unlearns" them.
 *
 * - The need that helped goes up.
 * - If another need helped, the suggested main need goes down a little.
 * - "Nothing helped" teaches nothing: crying can go on for many reasons.
 */
export function personalWeights(history: Feedback[]): Partial<Record<NeedId, number>> {
  const weights: Partial<Record<NeedId, number>> = {}
  const bump = (need: NeedId, factor: number) => {
    weights[need] = Math.min(max, Math.max(min, (weights[need] ?? 1) * factor))
  }
  for (const f of history.slice(-window)) {
    if (f.helped === null) continue
    bump(f.helped, up)
    if (f.helped !== f.predicted) bump(f.predicted, down)
  }
  return weights
}
