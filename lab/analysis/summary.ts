import type { FoundRates } from '../../src/sensors'
import type { Segment } from '../model'

export interface FoundSummary extends FoundRates {
  /** How many segments the means are over. */
  segments: number
}

/**
 * Mean found rates over the baby-alone segments that have run. Adult-in-view segments are left
 * out: there the model may have found the adult. Zeros when there are none.
 */
export function foundSummary(segments: Segment[]): FoundSummary {
  const found = segments.flatMap((s) => (s.result && !s.adultInView ? [s.result.found] : []))
  const mean = (pick: (f: FoundRates) => number) => (found.length === 0 ? 0 : found.reduce((sum, f) => sum + pick(f), 0) / found.length)
  return { face: mean((f) => f.face), hands: mean((f) => f.hands), pose: mean((f) => f.pose), segments: found.length }
}
