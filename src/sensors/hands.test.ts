import { describe, expect, it } from 'vitest'
import { clenchedFists, eyeRubbing, handToMouth } from './hands'
import { faceFrame, frames, hand } from './testing'

const FPS = 10
const MOUTH = { x: 0.5, y: 0.65 }
const RIGHT_EYE = { x: 0.42, y: 0.45 }

describe('handToMouth', () => {
  it('is the share of face frames with a fingertip at the mouth', () => {
    expect(handToMouth(frames(10, FPS, () => ({ face: faceFrame(), hands: [hand(MOUTH, 'closed')] })))).toBe(1)
    expect(handToMouth(frames(10, FPS, () => ({ face: faceFrame(), hands: [hand({ x: 0.1, y: 0.1 }, 'open')] })))).toBe(0)
  })

  it('is 0 with a face but no hands, and null with no face', () => {
    expect(handToMouth(frames(10, FPS, () => ({ face: faceFrame() })))).toBe(0)
    expect(handToMouth(frames(10, FPS, () => ({ hands: [hand(MOUTH, 'closed')] })))).toBeNull()
  })
})

describe('eyeRubbing', () => {
  it('counts a hand at the eye that keeps moving', () => {
    const rubbing = frames(10, FPS, (i) => ({
      face: faceFrame(),
      hands: [hand({ x: RIGHT_EYE.x + (i % 2 ? 0.03 : -0.03), y: RIGHT_EYE.y }, 'closed')],
    }))
    expect(eyeRubbing(rubbing)).toBeGreaterThanOrEqual(0.9)
  })

  it('does not count a hand held still at the eye', () => {
    const still = frames(10, FPS, () => ({ face: faceFrame(), hands: [hand(RIGHT_EYE, 'closed')] }))
    expect(eyeRubbing(still)).toBe(0)
  })

  it('is null with no face', () => {
    expect(eyeRubbing(frames(10, FPS, () => ({ hands: [hand(RIGHT_EYE, 'closed')] })))).toBeNull()
  })
})

describe('clenchedFists', () => {
  it('is the share of detected hands that are closed', () => {
    expect(clenchedFists(frames(10, FPS, () => ({ hands: [hand({ x: 0.3, y: 0.7 }, 'closed')] })))).toBe(1)
    expect(clenchedFists(frames(10, FPS, () => ({ hands: [hand({ x: 0.3, y: 0.7 }, 'open')] })))).toBe(0)
  })

  it('is null when no frame has a hand', () => {
    expect(clenchedFists(frames(10, FPS, () => ({ face: faceFrame() })))).toBeNull()
  })
})
