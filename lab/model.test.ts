import { describe, expect, it } from 'vitest'
import { SENSOR_SIGN_IDS, type SensorSignId } from '../src/sensors'
import {
  applyLabels,
  canRun,
  familyChoices,
  LabelsLockedError,
  makeSegment,
  pickForSecondLabeller,
  type LabelSet,
  type Segment,
  type SignLabel,
  type Video,
} from './model'

const video = (durationSec: number, id = 'v', family = 'F1'): Video => ({ id, family, source: 'own', ageBand: '0-3', durationSec })

describe('familyChoices', () => {
  it('starts at F1, the owner\'s own clips', () => {
    expect(familyChoices([])).toEqual({ existing: [], next: 'F1' })
  })

  it('lists each family once in number order and offers the next number', () => {
    const videos = [video(30, 'a', 'F2'), video(30, 'b', 'F10'), video(30, 'c', 'F1'), video(30, 'd', 'F2')]
    expect(familyChoices(videos)).toEqual({ existing: ['F1', 'F2', 'F10'], next: 'F11' })
  })
})

const labels = (value: SignLabel = 'absent'): LabelSet => ({
  signs: Object.fromEntries(SENSOR_SIGN_IDS.map((id) => [id, value])) as Record<SensorSignId, SignLabel>,
  crying: true,
})

const result = {
  scores: { 10: {}, 5: {} },
  found: { face: 1, hands: 1, pose: 1 },
  cry: 0.5,
  loudnessDb: null,
  msPerFrame: { face: 1, hands: 1, pose: 1 },
} as unknown as Segment['result']

describe('makeSegment', () => {
  it('takes 10 seconds, or 8–10 at the end of the video', () => {
    expect(makeSegment(video(30), 5, false).lengthSec).toBe(10)
    expect(makeSegment(video(30), 21, false).lengthSec).toBe(9)
    expect(makeSegment(video(9), 0, false).lengthSec).toBe(9)
  })

  it('rejects segments under 8 seconds or before the start', () => {
    expect(() => makeSegment(video(30), 23, false)).toThrow(RangeError)
    expect(() => makeSegment(video(7), 0, false)).toThrow(RangeError)
    expect(() => makeSegment(video(30), -1, false)).toThrow(RangeError)
  })

  it('starts with no labels and no result', () => {
    expect(makeSegment(video(30), 0, true)).toEqual({ videoId: 'v', startSec: 0, lengthSec: 10, adultInView: true, labels: {} })
  })
})

describe('applyLabels', () => {
  const fresh = () => makeSegment(video(30), 0, false)

  it('lets A relabel until the segment has a result', () => {
    const once = applyLabels(fresh(), 'A', labels('absent'))
    const twice = applyLabels(once, 'A', labels('present'))
    expect(twice.labels.A?.signs.oval_mouth).toBe('present')
    expect(canRun(twice)).toBe(true)
    expect(() => applyLabels({ ...twice, result }, 'A', labels('absent'))).toThrow(LabelsLockedError)
  })

  it('locks B after the first save', () => {
    const once = applyLabels(fresh(), 'B', labels())
    expect(() => applyLabels(once, 'B', labels('present'))).toThrow(LabelsLockedError)
  })

  it('does not change the segment it was given', () => {
    const segment = fresh()
    applyLabels(segment, 'A', labels())
    expect(segment.labels).toEqual({})
    expect(canRun(segment)).toBe(false)
  })
})

describe('pickForSecondLabeller', () => {
  const seg = (videoId: string, tag: string, options: { adult?: boolean; labelled?: boolean } = {}): Segment => ({
    videoId,
    startSec: Number(tag.charCodeAt(0)),
    lengthSec: 10,
    adultInView: options.adult ?? false,
    labels: options.labelled === false ? {} : { A: labels() },
  })

  it('spreads the picks across videos before taking a second from any', () => {
    const segments = [
      seg('V1', 'a'),
      seg('V1', 'b'),
      seg('V2', 'a'),
      seg('V2', 'x', { adult: true }),
      seg('V2', 'y', { labelled: false }),
      seg('V1', 'c'),
      seg('V3', 'a'),
      seg('V3', 'b'),
      seg('V1', 'd'),
    ]
    const picked = pickForSecondLabeller(segments, 4)
    expect(picked).toEqual([segments[0], segments[2], segments[6], segments[1]])
  })
})
