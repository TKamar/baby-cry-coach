import { describe, expect, it } from 'vitest'
import { SENSOR_SIGN_IDS, type SensorSignId, type SignScores } from '../../src/sensors'
import type { LabelSet, Segment, SignLabel } from '../model'
import { agreement, evaluateAll, evaluateCases, judge, learnCutoff, outcomeFor, type Case } from './evaluate'

function c(videoId: string, present: boolean, score: number | null, extra: Partial<Case> = {}): Case {
  return { videoId, present, score, crying: false, adultInView: false, ...extra }
}

/** V1 has two weak "present" scores; every other video separates cleanly. */
const looCases = (): Case[] => [
  c('V1', true, 0.3),
  c('V1', true, 0.3),
  c('V2', true, 0.9),
  c('V2', false, 0.2),
  c('V3', true, 0.9),
  c('V3', false, 0.2),
  c('V4', true, 0.9),
  c('V4', false, 0.2),
  c('V5', false, 0.1),
  c('V6', false, 0.1),
]

describe('judge', () => {
  it('never judges a missing score as present', () => {
    expect(judge(null, -Infinity)).toBe(false)
    expect(judge(0.5, 0.4)).toBe(true)
    expect(judge(0.4, 0.4)).toBe(false)
  })
})

describe('learnCutoff', () => {
  it('picks the midpoint that separates present from absent', () => {
    expect(learnCutoff([c('V', true, 0.8), c('V', true, 0.9), c('V', false, 0.1), c('V', false, 0.2)])).toBeCloseTo(0.5)
  })

  it('breaks a tie toward the higher cut-off', () => {
    // 0.35 and 0.8 both reach (caught + quiet) / 2 = 0.75.
    expect(learnCutoff([c('V', true, 0.6), c('V', true, 0.9), c('V', false, 0.1), c('V', false, 0.7)])).toBeCloseTo(0.8)
  })
})

describe('outcomeFor', () => {
  const r = (caught: number, quiet: number) => ({ caught, quiet, present: 10, absent: 10 })
  it('applies the 75% and 60% bars to both rates', () => {
    expect(outcomeFor(r(0.75, 0.75))).toBe('camera')
    expect(outcomeFor(r(0.74, 0.9))).toBe('confirm')
    expect(outcomeFor(r(0.6, 0.6))).toBe('confirm')
    expect(outcomeFor(r(0.59, 1))).toBe('ask')
  })
})

describe('evaluateCases', () => {
  it('judges each segment with a cut-off learned only from the other videos', () => {
    const result = evaluateCases(looCases())
    expect(result.main).toEqual({ caught: 0.6, quiet: 1, present: 5, absent: 5 })
    expect(result.outcome).toBe('confirm')
  })

  it('needs 5 present and 5 absent segments, each from at least 3 videos', () => {
    const fourPresent = looCases().slice(1)
    expect(evaluateCases(fourPresent).outcome).toBe('not-enough-clips')
    expect(evaluateCases(fourPresent).main).toBeNull()

    const twoVideos = [
      c('V1', true, 0.9),
      c('V1', true, 0.9),
      c('V1', true, 0.9),
      c('V2', true, 0.9),
      c('V2', true, 0.9),
      ...['V3', 'V4', 'V5', 'V6', 'V7'].map((v) => c(v, false, 0.1)),
    ]
    expect(evaluateCases(twoVideos).outcome).toBe('not-enough-clips')
    expect(evaluateCases(twoVideos).counts).toEqual({ present: 5, absent: 5, videosPresent: 2, videosAbsent: 5 })
  })

  it('reports adult-in-view segments apart, judged with the other videos\' baby-alone cut-off', () => {
    const withAdult = [...looCases(), c('V7', true, 0.5, { adultInView: true }), c('V7', false, 0.0, { adultInView: true })]
    const result = evaluateCases(withAdult)
    expect(result.main).toEqual(evaluateCases(looCases()).main)
    // The cut-off learned from V1–V6 is 0.25: 0.5 is caught and 0.0 stays quiet.
    expect(result.adultInView).toEqual({ caught: 1, quiet: 1, present: 1, absent: 1 })
  })

  it('restricts the crying-only rates to crying segments of the main judgments', () => {
    const cases = looCases()
    cases[0].crying = true // V1 present, missed
    cases[2].crying = true // V2 present, caught
    cases[8].crying = true // V5 absent, quiet
    expect(evaluateCases(cases).cryingOnly).toEqual({ caught: 0.5, quiet: 1, present: 2, absent: 1 })
  })
})

function scores(value: number | null): SignScores {
  return Object.fromEntries(SENSOR_SIGN_IDS.map((id) => [id, value])) as SignScores
}

function labels(overrides: Partial<Record<SensorSignId, SignLabel>> = {}, crying = true): LabelSet {
  const signs = Object.fromEntries(SENSOR_SIGN_IDS.map((id) => [id, 'absent'])) as Record<SensorSignId, SignLabel>
  return { signs: { ...signs, ...overrides }, crying }
}

function segment(videoId: string, a: LabelSet | undefined, scored: boolean, b?: LabelSet): Segment {
  return {
    videoId,
    startSec: 0,
    lengthSec: 10,
    adultInView: false,
    labels: { ...(a ? { A: a } : {}), ...(b ? { B: b } : {}) },
    ...(scored
      ? {
          result: {
            scores: { 10: scores(0.5), 5: scores(0.5) },
            found: { face: 1, hands: 1, pose: 1 },
            cry: 0.5,
            loudnessDb: null,
            msPerFrame: { face: 10, hands: 10, pose: 10 },
          },
        }
      : {}),
  }
}

describe('evaluateAll', () => {
  const segments = [
    segment('V1', labels({ oval_mouth: 'present' }), true),
    segment('V2', labels({ oval_mouth: 'cant-see' }), true),
    segment('V3', labels({ oval_mouth: 'present' }), false),
  ]
  const rows = evaluateAll(segments)

  it('gives one row per sign and frame rate, plus the cry check', () => {
    expect(rows).toHaveLength(23)
    expect(rows.filter((r) => r.sign === 'crying')).toEqual([expect.objectContaining({ fps: null, cryingOnly: null, adultInView: null })])
  })

  it('leaves out "can\'t see" labels and segments that were not run', () => {
    const oval = rows.find((r) => r.sign === 'oval_mouth' && r.fps === 10)!
    expect(oval.counts).toEqual({ present: 1, absent: 0, videosPresent: 1, videosAbsent: 0 })
    const crying = rows.find((r) => r.sign === 'crying')!
    expect(crying.counts.present).toBe(2)
  })
})

describe('agreement', () => {
  it('compares the two labellers where both could see the sign', () => {
    const segments = [
      segment('V1', labels({ oval_mouth: 'present' }), true, labels({ oval_mouth: 'present' })),
      segment('V2', labels({ oval_mouth: 'absent' }), true, labels({ oval_mouth: 'present' })),
      segment('V3', labels({ oval_mouth: 'present' }), true, labels({ oval_mouth: 'cant-see' })),
      segment('V4', labels({ oval_mouth: 'present' }), true),
    ]
    const rows = agreement(segments)
    expect(rows.find((r) => r.sign === 'oval_mouth')).toEqual({ sign: 'oval_mouth', agree: 0.5, n: 2 })
    expect(rows.find((r) => r.sign === 'crying')).toEqual({ sign: 'crying', agree: 1, n: 3 })
    expect(rows).toHaveLength(12)
  })
})
