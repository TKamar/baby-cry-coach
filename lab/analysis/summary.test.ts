import { describe, expect, it } from 'vitest'
import type { Segment, SegmentResult } from '../model'
import { foundSummary } from './summary'

const result = (face: number): SegmentResult => ({
  scores: { 10: {} as SegmentResult['scores'][10], 5: {} as SegmentResult['scores'][5] },
  found: { face, hands: face, pose: face },
  cry: null,
  loudnessDb: null,
  msPerFrame: { face: 1, hands: 1, pose: 1 },
})
const segment = (adultInView: boolean, found?: number): Segment => ({
  videoId: 'v',
  startSec: 0,
  lengthSec: 10,
  adultInView,
  labels: {},
  ...(found === undefined ? {} : { result: result(found) }),
})

describe('foundSummary', () => {
  it('averages found rates over run baby-alone segments only, where an adult cannot be the one found', () => {
    const summary = foundSummary([segment(false, 1), segment(false, 0.5), segment(true, 0), segment(false)])
    expect(summary).toEqual({ face: 0.75, hands: 0.75, pose: 0.75, segments: 2 })
  })

  it('is zero over zero segments when nothing baby-alone has run', () => {
    expect(foundSummary([segment(true, 1)])).toEqual({ face: 0, hands: 0, pose: 0, segments: 0 })
  })
})
