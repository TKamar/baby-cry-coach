import signsData from '../content/signs.json'
import { ageBand, inGrowthSpurt } from './age'
import { NEED_IDS, type EngineInput, type EngineResult, type NeedId, type Reason } from './types'

/** How strongly the sound the parent heard counts. High, but not absolute. */
export const SOUND_WEIGHT = 3
/** Ignore tiny score differences when explaining. */
const MIN_EFFECT = 1.05

const signWeights = new Map<string, Partial<Record<NeedId, number>>>(
  signsData.signs.map((s) => [s.id, s.weights as Partial<Record<NeedId, number>>]),
)

/**
 * Rule-based scoring engine. Pure function, no I/O, so it is easy to test.
 *
 * 1. Red flags override everything.
 * 2. Start every need at 1 and adjust from context (log + age).
 * 3. Multiply by the weights of every sign seen.
 * 4. Multiply the need matching the heard sound by SOUND_WEIGHT.
 * 5. Apply per-baby personal weights.
 * 6. Top two needs become primary and secondary; confidence comes from the gap.
 */
export function scoreNeeds(input: EngineInput): EngineResult {
  if (input.redFlags && input.redFlags.length > 0) {
    return { kind: 'emergency', redFlags: [...input.redFlags] }
  }

  const scores: Record<NeedId, number> = { hunger: 1, tired: 1, burp: 1, gas: 1, discomfort: 1 }
  const reasons: Reason[] = []
  const band = ageBand(input.ageDays)

  // Context: time since last feed.
  if (input.minutesSinceFeed !== undefined) {
    const ratio = input.minutesSinceFeed / band.feedIntervalMin
    // 0 right after a feed, 1 at the usual interval, capped at 2.5.
    const hungerFactor = Math.min(2.5, Math.max(0.3, ratio * 1.5))
    scores.hunger *= hungerFactor
    if (hungerFactor >= MIN_EFFECT) reasons.push({ kind: 'sinceFeed', minutes: input.minutesSinceFeed })

    if (input.minutesSinceFeed <= 30) {
      scores.burp *= 1.8
      scores.gas *= 1.2
      reasons.push({ kind: 'recentFeed', minutes: input.minutesSinceFeed })
    }
  }

  // Context: time awake.
  if (input.minutesAwake !== undefined) {
    const ratio = input.minutesAwake / band.wakeWindowMin
    const tiredFactor = Math.min(2.5, Math.max(0.5, ratio * 1.3))
    scores.tired *= tiredFactor
    if (tiredFactor >= MIN_EFFECT) reasons.push({ kind: 'awake', minutes: input.minutesAwake })
  }

  if (inGrowthSpurt(input.ageDays)) {
    scores.hunger *= 1.3
    reasons.push({ kind: 'growthSpurt' })
  }

  // Signs.
  for (const sign of input.signs ?? []) {
    const weights = signWeights.get(sign)
    if (!weights) continue
    for (const [need, w] of Object.entries(weights) as Array<[NeedId, number]>) {
      scores[need] *= w
      if (w >= MIN_EFFECT) reasons.push({ kind: 'sign', sign, need })
    }
  }

  // Sound heard by the parent.
  if (input.heardSound) {
    scores[input.heardSound] *= SOUND_WEIGHT
    reasons.push({ kind: 'sound', need: input.heardSound })
  }

  // Personal weights learned for this baby.
  for (const [need, w] of Object.entries(input.personalWeights ?? {}) as Array<[NeedId, number]>) {
    scores[need] *= w
    if (w >= MIN_EFFECT) reasons.push({ kind: 'personal', need })
  }

  const ranking = NEED_IDS.map((need) => ({ need, score: scores[need] })).sort((a, b) => b.score - a.score)
  const [first, second] = ranking
  const confidence = first.score === 0 ? 0 : Math.max(0, Math.min(1, (first.score - second.score) / first.score))

  return {
    kind: 'needs',
    primary: first.need,
    secondary: second.need,
    confidence,
    ranking,
    reasons,
  }
}
