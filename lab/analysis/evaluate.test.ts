import { describe, expect, it } from 'vitest'
import { SENSOR_SIGN_IDS, type SensorSignId, type SignScores } from '../../src/sensors'
import type { LabelSet, Segment, SignLabel, Video } from '../model'
import { agreement, evaluateAll, evaluateCases, judge, learnCutoff, outcomeFor, type Case } from './evaluate'

function c(family: string, present: boolean, score: number | null, extra: Partial<Case> = {}): Case {
  return { family, present, score, crying: false, adultInView: false, ...extra }
}

/** F1 has two weak "present" scores; every other family separates cleanly. */
const looCases = (): Case[] => [
  c('F1', true, 0.3),
  c('F1', true, 0.3),
  c('F2', true, 0.9),
  c('F2', false, 0.2),
  c('F3', true, 0.9),
  c('F3', false, 0.2),
  c('F4', true, 0.9),
  c('F4', false, 0.2),
  c('F5', false, 0.1),
  c('F6', false, 0.1),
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
  it('judges each segment with a cut-off learned only from the other families', () => {
    const result = evaluateCases(looCases())
    expect(result.main).toEqual({ caught: 0.6, quiet: 1, present: 5, absent: 5 })
    expect(result.outcome).toBe('confirm')
  })

  it('needs 5 present and 5 absent segments, each group from at least 3 families', () => {
    const fourPresent = looCases().slice(1)
    expect(evaluateCases(fourPresent).outcome).toBe('not-enough-clips')
    expect(evaluateCases(fourPresent).main).toBeNull()

    const twoFamilies = [
      c('F1', true, 0.9),
      c('F1', true, 0.9),
      c('F1', true, 0.9),
      c('F2', true, 0.9),
      c('F2', true, 0.9),
      ...['F3', 'F4', 'F5', 'F6', 'F7'].map((f) => c(f, false, 0.1)),
    ]
    expect(evaluateCases(twoFamilies).outcome).toBe('not-enough-clips')
    expect(evaluateCases(twoFamilies).counts).toEqual({ present: 5, absent: 5, familiesPresent: 2, familiesAbsent: 5 })
  })

  it('reports adult-in-view segments apart, judged with the other families\' baby-alone cut-off', () => {
    const withAdult = [...looCases(), c('F7', true, 0.5, { adultInView: true }), c('F7', false, 0.0, { adultInView: true })]
    const result = evaluateCases(withAdult)
    expect(result.main).toEqual(evaluateCases(looCases()).main)
    // The cut-off learned from F1–F6 is 0.25: 0.5 is caught and 0.0 stays quiet.
    expect(result.adultInView).toEqual({ caught: 1, quiet: 1, present: 1, absent: 1 })
  })

  it('restricts the crying-only rates to crying segments of the main judgments', () => {
    const cases = looCases()
    cases[0].crying = true // F1 present, missed
    cases[2].crying = true // F2 present, caught
    cases[8].crying = true // F5 absent, quiet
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

function segment(videoId: string, a: LabelSet | undefined, scored: boolean, b?: LabelSet, cry = 0.5): Segment {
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
            cry,
            loudnessDb: null,
            msPerFrame: { face: 10, hands: 10, pose: 10 },
          },
        }
      : {}),
  }
}

function video(id: string, family: string): Video {
  return { id, family, source: 'friend', ageBand: '0-3', durationSec: 60 }
}

describe('evaluateAll', () => {
  const videos = [video('V1', 'F1'), video('V2', 'F1'), video('V3', 'F2')]
  const segments = [
    segment('V1', labels({ oval_mouth: 'present' }), true),
    segment('V2', labels({ oval_mouth: 'present' }), true),
    segment('V3', labels({ oval_mouth: 'cant-see' }), true),
    segment('V3', labels({ oval_mouth: 'present' }), false),
  ]
  const rows = evaluateAll(segments, videos)

  it('gives one row per sign and frame rate, plus the cry check', () => {
    expect(rows).toHaveLength(23)
    expect(rows.filter((r) => r.sign === 'crying')).toEqual([expect.objectContaining({ fps: null, cryingOnly: null, adultInView: null })])
  })

  it('leaves out "can\'t see" labels and segments that were not run', () => {
    const oval = rows.find((r) => r.sign === 'oval_mouth' && r.fps === 10)!
    expect(oval.counts.present).toBe(2)
    const crying = rows.find((r) => r.sign === 'crying')!
    expect(crying.counts.present).toBe(3)
  })

  it('counts two videos of one family as one family', () => {
    const oval = rows.find((r) => r.sign === 'oval_mouth' && r.fps === 10)!
    expect(oval.counts).toEqual({ present: 2, absent: 0, familiesPresent: 1, familiesAbsent: 0 })
  })

  it('leaves out segments whose video is gone', () => {
    const withOrphan = evaluateAll([...segments, segment('V9', labels(), true)], videos)
    expect(withOrphan.find((r) => r.sign === 'crying')!.counts.present).toBe(3)
  })

  it('never lets two videos of one family set each other\'s cut-off', () => {
    // As looCases, but family F1's two weak "present" segments come from two different videos.
    // Leaving out one video at a time would let each teach the other and catch both.
    const cry = (videoId: string, crying: boolean, score: number) => segment(videoId, labels({}, crying), true, undefined, score)
    const familyVideos = [
      video('V1a', 'F1'),
      video('V1b', 'F1'),
      ...['F2', 'F3', 'F4', 'F5', 'F6'].map((f) => video(`V${f}`, f)),
    ]
    const cries = [
      cry('V1a', true, 0.3),
      cry('V1b', true, 0.3),
      ...['F2', 'F3', 'F4'].flatMap((f) => [cry(`V${f}`, true, 0.9), cry(`V${f}`, false, 0.2)]),
      cry('VF5', false, 0.1),
      cry('VF6', false, 0.1),
    ]
    const crying = evaluateAll(cries, familyVideos).find((r) => r.sign === 'crying')!
    expect(crying.main).toEqual({ caught: 0.6, quiet: 1, present: 5, absent: 5 })
    expect(crying.outcome).toBe('confirm')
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
