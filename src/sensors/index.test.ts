import { describe, expect, it } from 'vitest'
import { everyOther, foundRates, scoreSegment, SENSOR_SIGN_IDS } from './index'
import { faceFrame, frames, hand, pose } from './testing'

const FPS = 10

describe('scoreSegment', () => {
  it('scores every sensor sign, with one movement score for writhing and squirming', () => {
    const scores = scoreSegment(
      frames(20, FPS, (i) => ({
        face: faceFrame({ jawOpen: 0.5 }, { mouth: 'round' }),
        hands: [hand({ x: 0.3, y: 0.7 }, 'closed')],
        pose: pose('straight', 1, (i % 2) * 0.01),
      })),
      FPS,
    )
    expect(Object.keys(scores).sort()).toEqual([...SENSOR_SIGN_IDS].sort())
    expect(scores.writhing).not.toBeNull()
    expect(scores.writhing).toBe(scores.squirming)
  })

  it('gives null for every sign when nothing was detected', () => {
    const scores = scoreSegment(frames(20, FPS, () => ({})), FPS)
    for (const id of SENSOR_SIGN_IDS) expect(scores[id], id).toBeNull()
  })
})

describe('foundRates', () => {
  it('is the share of frames where each model found the baby', () => {
    const found = foundRates(frames(10, FPS, (i) => (i < 4 ? { face: faceFrame() } : {})))
    expect(found).toEqual({ face: 0.4, hands: 0, pose: 0 })
  })
})

describe('everyOther', () => {
  it('halves the frame rate', () => {
    const half = everyOther(frames(10, FPS, () => ({})))
    expect(half).toHaveLength(5)
    expect(half.map((f) => f.t)).toEqual([0, 0.2, 0.4, 0.6, 0.8])
  })
})
