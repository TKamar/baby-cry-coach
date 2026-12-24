import { describe, expect, it } from 'vitest'
import { furrowedBrows, ovalMouth, rooting, sucking, yawning } from './face'
import { faceFrame, frames } from './testing'

const FPS = 10

describe('ovalMouth', () => {
  it('is the share of frames with an open, rounded mouth', () => {
    const round = () => ({ face: faceFrame({ jawOpen: 0.6 }, { mouth: 'round' }) })
    const closed = () => ({ face: faceFrame({ jawOpen: 0 }, { mouth: 'closed' }) })
    expect(ovalMouth(frames(10, FPS, round))).toBe(1)
    expect(ovalMouth(frames(10, FPS, closed))).toBe(0)
    expect(ovalMouth(frames(10, FPS, (i) => (i % 2 ? round() : closed())))).toBe(0.5)
  })

  it('is null when no frame has a face', () => {
    expect(ovalMouth(frames(10, FPS, () => ({})))).toBeNull()
  })
})

describe('yawning', () => {
  it('is the longest run, in seconds, of a wide-open jaw with closing eyes', () => {
    const yawn = frames(20, FPS, () => ({
      face: faceFrame({ jawOpen: 0.8, eyeBlinkLeft: 0.9, eyeBlinkRight: 0.9 }, { mouth: 'round' }),
    }))
    expect(yawning(yawn, FPS)).toBeCloseTo(2)
  })

  it('is 0 when the eyes stay open', () => {
    const cry = frames(20, FPS, () => ({
      face: faceFrame({ jawOpen: 0.8, eyeBlinkLeft: 0, eyeBlinkRight: 0 }, { mouth: 'round' }),
    }))
    expect(yawning(cry, FPS)).toBe(0)
  })

  it('is null when no frame has a face', () => {
    expect(yawning(frames(10, FPS, () => ({})), FPS)).toBeNull()
  })
})

describe('furrowedBrows', () => {
  it('is the 90th percentile of the brows pulled down', () => {
    const down = frames(10, FPS, () => ({ face: faceFrame({ browDownLeft: 0.8, browDownRight: 0.8 }) }))
    expect(furrowedBrows(down)).toBeCloseTo(0.8, 2)
  })

  it('is null when no frame has a face', () => {
    expect(furrowedBrows(frames(10, FPS, () => ({})))).toBeNull()
  })
})

describe('sucking', () => {
  const jaw = (value: (t: number) => number) => frames(50, FPS, (_, t) => ({ face: faceFrame({ jawOpen: value(t) }) }))

  it('is high for a 2 Hz jaw rhythm', () => {
    expect(sucking(jaw((t) => 0.3 + 0.2 * Math.sin(2 * Math.PI * 2 * t)), FPS)).toBeGreaterThanOrEqual(0.5)
  })

  it('is low for a still jaw or a slow drift', () => {
    expect(sucking(jaw(() => 0.3), FPS)).toBeLessThan(0.1)
    expect(sucking(jaw((t) => 0.3 + 0.2 * Math.sin(2 * Math.PI * 0.2 * t)), FPS)).toBeLessThan(0.3)
  })

  it('is null when faces are found in under half the frames', () => {
    const sparse = frames(10, FPS, (i) => (i < 4 ? { face: faceFrame({ jawOpen: 0.3 }) } : {}))
    expect(sucking(sparse, FPS)).toBeNull()
  })
})

describe('rooting', () => {
  const heads = (yaw: (i: number) => number) => frames(40, FPS, (i) => ({ face: faceFrame({}, { yawDeg: yaw(i) }) }))

  it('counts head swings of at least 15 degrees', () => {
    // −20, +20, −20, +20, each held for 1 s.
    expect(rooting(heads((i) => (Math.floor(i / 10) % 2 ? 20 : -20)))).toBeGreaterThanOrEqual(3)
  })

  it('is 0 for a still head or small wobbles', () => {
    expect(rooting(heads(() => 10))).toBe(0)
    expect(rooting(heads((i) => (i % 2 ? 5 : -5)))).toBe(0)
  })

  it('is null when no frame has a face', () => {
    expect(rooting(frames(10, FPS, () => ({})))).toBeNull()
  })
})
