import { describe, expect, it } from 'vitest'
import { SENSOR_SIGN_IDS, type SensorSignId, type SignScores } from '../../src/sensors'
import type { LabelSet, Segment, SignLabel, Video } from '../model'
import { buildExport } from './export'

const HASH_A = 'a'.repeat(64)
const HASH_B = 'b'.repeat(64)

const videos: Video[] = [
  { id: HASH_A, family: 'F1', source: 'own', ageBand: '0-3', durationSec: 40 },
  { id: HASH_B, family: 'F3', source: 'friend', ageBand: '3-6', durationSec: 25 },
]

const labels: LabelSet = {
  signs: Object.fromEntries(SENSOR_SIGN_IDS.map((id) => [id, 'absent'])) as Record<SensorSignId, SignLabel>,
  crying: true,
}
const scores = Object.fromEntries(SENSOR_SIGN_IDS.map((id) => [id, 0.5])) as SignScores

function segment(videoId: string, startSec: number, scored: boolean): Segment {
  return {
    id: startSec + 100,
    videoId,
    startSec,
    lengthSec: 10,
    adultInView: false,
    labels: { A: labels },
    ...(scored
      ? {
          result: {
            scores: { 10: scores, 5: scores },
            found: { face: 1, hands: 0.5, pose: 0.2 },
            cry: 0.4,
            loudnessDb: { median: -30, max: -12 },
            msPerFrame: { face: 12, hands: 9, pose: 20 },
          },
        }
      : {}),
  }
}

describe('buildExport', () => {
  const segments = [segment(HASH_B, 0, true), segment(HASH_A, 5, true), segment(HASH_A, 20, false)]
  const exported = buildExport(videos, segments, '2026-12-25')
  const json = JSON.stringify(exported)

  it('renumbers videos, families and segments in order of first appearance', () => {
    expect(exported.segments.map((s) => [s.id, s.video, s.family, s.source])).toEqual([
      ['S01', 'V01', 'F01', 'friend'],
      ['S02', 'V02', 'F02', 'own'],
    ])
    expect(exported).toMatchObject({ version: 1, createdOn: '2026-12-25', segmentSec: 10, fps: [10, 5] })
  })

  it('evaluates by family', () => {
    expect(exported.evaluation.find((r) => r.sign === 'crying')!.counts).toEqual({
      present: 2,
      absent: 0,
      familiesPresent: 2,
      familiesAbsent: 0,
    })
  })

  it('counts segments that were not run instead of listing them', () => {
    expect(exported.skipped).toBe(1)
  })

  it('carries no file hash, name or path', () => {
    expect(json).not.toContain(HASH_A)
    expect(json).not.toContain(HASH_B)
    expect(json).not.toMatch(/"(name|file|fileName|path|videoId)"\s*:/)
  })

  it('includes the evaluation and the agreement tables', () => {
    expect(exported.evaluation).toHaveLength(23)
    expect(exported.agreement).toHaveLength(12)
  })
})
