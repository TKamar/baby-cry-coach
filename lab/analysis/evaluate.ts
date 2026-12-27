// The stage 0 decision rule (docs/specs/2026-12-24-stage0-sensor-feasibility.md, "Scoring and the decision").
import { SENSOR_SIGN_IDS, type SensorSignId } from '../../src/sensors'
import type { Segment, Video } from '../model'

/** Both rates at least this: the camera fills in the sign (the owner's bar). */
export const CAMERA = 0.75
/** Both rates at least this: the app pre-ticks the sign for the parent to confirm (the owner's bar). */
export const CONFIRM = 0.6
/** Fewer counted segments than this, present or absent, and the sign is not tested. */
export const MIN_SEGMENTS = 5
/** Each group must come from at least this many families. */
export const MIN_FAMILIES = 3

export type Outcome = 'camera' | 'confirm' | 'ask' | 'not-enough-clips'

/** One labelled segment for one sign: the owner's label and the detector's score. */
export interface Case {
  /** The family's code: all videos of one baby share it. */
  family: string
  present: boolean
  score: number | null
  crying: boolean
  adultInView: boolean
}

/** Caught: share of present segments judged present. Quiet: share of absent segments judged absent. 0 when a count is 0. */
export interface Rates {
  caught: number
  quiet: number
  present: number
  absent: number
}

export interface Counts {
  present: number
  absent: number
  familiesPresent: number
  familiesAbsent: number
}

export interface CaseEvaluation {
  outcome: Outcome
  main: Rates | null
  cryingOnly: Rates | null
  adultInView: Rates | null
  /** Baby-alone segments counted for the minimums. */
  counts: Counts
}

export interface EvaluationRow extends CaseEvaluation {
  sign: SensorSignId | 'crying'
  fps: 10 | 5 | null
}

export interface AgreementRow {
  sign: SensorSignId | 'crying'
  /** Share of segments where both labellers gave the same answer; 0 when n is 0. */
  agree: number
  n: number
}

/** Present only for a real score above the cut-off: a segment where the model found nothing is absent. */
export function judge(score: number | null, cutoff: number): boolean {
  return score !== null && score > cutoff
}

function rates(judged: { present: boolean; judged: boolean }[]): Rates {
  const present = judged.filter((j) => j.present)
  const absent = judged.filter((j) => !j.present)
  const share = (part: number, whole: number) => (whole === 0 ? 0 : part / whole)
  return {
    caught: share(present.filter((j) => j.judged).length, present.length),
    quiet: share(absent.filter((j) => !j.judged).length, absent.length),
    present: present.length,
    absent: absent.length,
  }
}

/** The cut-off that maximises (caught + quiet) / 2 on `train`; ties go to the higher cut-off. */
export function learnCutoff(train: Case[]): number {
  const distinct = [...new Set(train.flatMap((c) => (c.score === null ? [] : [c.score])))].sort((a, b) => a - b)
  const candidates = [-Infinity, ...distinct.slice(1).map((s, i) => (distinct[i] + s) / 2), Infinity]
  let best = -Infinity
  let bestScore = -1
  for (const cutoff of candidates) {
    const r = rates(train.map((c) => ({ present: c.present, judged: judge(c.score, cutoff) })))
    const balanced = (r.caught + r.quiet) / 2
    if (balanced >= bestScore) {
      bestScore = balanced
      best = cutoff
    }
  }
  return best
}

export function outcomeFor(r: Rates): Outcome {
  if (r.caught >= CAMERA && r.quiet >= CAMERA) return 'camera'
  if (r.caught >= CONFIRM && r.quiet >= CONFIRM) return 'confirm'
  return 'ask'
}

function countCases(cases: Case[]): Counts {
  const present = cases.filter((c) => c.present)
  const absent = cases.filter((c) => !c.present)
  return {
    present: present.length,
    absent: absent.length,
    familiesPresent: new Set(present.map((c) => c.family)).size,
    familiesAbsent: new Set(absent.map((c) => c.family)).size,
  }
}

/**
 * Baby-alone cases decide the outcome. Every case is judged with the cut-off learned from the
 * baby-alone cases of all other families, so a baby never sets its own cut-off, even across videos.
 */
export function evaluateCases(cases: Case[]): CaseEvaluation {
  const alone = cases.filter((c) => !c.adultInView)
  const counts = countCases(alone)
  if (
    counts.present < MIN_SEGMENTS ||
    counts.absent < MIN_SEGMENTS ||
    counts.familiesPresent < MIN_FAMILIES ||
    counts.familiesAbsent < MIN_FAMILIES
  ) {
    return { outcome: 'not-enough-clips', main: null, cryingOnly: null, adultInView: null, counts }
  }

  const cutoffs = new Map<string, number>()
  const cutoffFor = (family: string) => {
    if (!cutoffs.has(family)) cutoffs.set(family, learnCutoff(alone.filter((c) => c.family !== family)))
    return cutoffs.get(family)!
  }
  const judgeCase = (c: Case) => ({ present: c.present, crying: c.crying, judged: judge(c.score, cutoffFor(c.family)) })

  const mainJudged = alone.map(judgeCase)
  const main = rates(mainJudged)
  const crying = mainJudged.filter((j) => j.crying)
  const adult = cases.filter((c) => c.adultInView)
  return {
    outcome: outcomeFor(main),
    main,
    cryingOnly: crying.length === 0 ? null : rates(crying),
    adultInView: adult.length === 0 ? null : rates(adult.map(judgeCase)),
    counts,
  }
}

/**
 * Every sign at 10 and 5 fps, then the cry check, from labeller A's labels on segments that were
 * run. Each segment counts for its video's family; segments whose video is gone are left out.
 */
export function evaluateAll(segments: Segment[], videos: Video[]): EvaluationRow[] {
  const familyOf = new Map(videos.map((v) => [v.id, v.family]))
  const scored = segments.flatMap((s) => {
    const family = familyOf.get(s.videoId)
    return s.result !== undefined && s.labels.A !== undefined && family !== undefined ? [{ ...s, family }] : []
  })
  const rows: EvaluationRow[] = []
  for (const sign of SENSOR_SIGN_IDS) {
    for (const fps of [10, 5] as const) {
      const cases = scored
        .filter((s) => s.labels.A!.signs[sign] !== 'cant-see')
        .map((s) => ({
          family: s.family,
          present: s.labels.A!.signs[sign] === 'present',
          score: s.result!.scores[fps][sign],
          crying: s.labels.A!.crying,
          adultInView: s.adultInView,
        }))
      rows.push({ sign, fps, ...evaluateCases(cases) })
    }
  }
  const cryCases = scored.map((s) => ({
    family: s.family,
    present: s.labels.A!.crying,
    score: s.result!.cry,
    crying: s.labels.A!.crying,
    adultInView: false,
  }))
  rows.push({ sign: 'crying', fps: null, ...evaluateCases(cryCases), cryingOnly: null, adultInView: null })
  return rows
}

/** How often labellers A and B agree, per sign (where both could see it) and for crying. */
export function agreement(segments: Segment[]): AgreementRow[] {
  const both = segments.flatMap((s) => (s.labels.A && s.labels.B ? [{ a: s.labels.A, b: s.labels.B }] : []))
  const row = (sign: SensorSignId | 'crying', pairs: [unknown, unknown][]): AgreementRow => ({
    sign,
    agree: pairs.length === 0 ? 0 : pairs.filter(([x, y]) => x === y).length / pairs.length,
    n: pairs.length,
  })
  const rows = SENSOR_SIGN_IDS.map((sign) =>
    row(
      sign,
      both
        .map(({ a, b }) => [a.signs[sign], b.signs[sign]] as [unknown, unknown])
        .filter(([x, y]) => x !== 'cant-see' && y !== 'cant-see'),
    ),
  )
  rows.push(row('crying', both.map(({ a, b }) => [a.crying, b.crying])))
  return rows
}
