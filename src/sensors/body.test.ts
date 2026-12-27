import { describe, expect, it } from 'vitest'
import { legsDrawnUp, movement } from './body'
import { frames, pose, unseen } from './testing'

const FPS = 10
const KNEES = [25, 26]
const ANKLES = [27, 28]

describe('pose points the model cannot see', () => {
  it('legsDrawnUp counts only a side whose shoulder, hip and knee are visible', () => {
    expect(legsDrawnUp(frames(10, FPS, () => ({ pose: unseen(pose('drawn-up'), KNEES) })))).toBeNull()
    expect(legsDrawnUp(frames(10, FPS, () => ({ pose: unseen(pose('drawn-up'), [25]) })))).toBe(1)
    expect(legsDrawnUp(frames(10, FPS, () => ({ pose: unseen(pose('straight'), [26]) })))).toBe(0)
  })

  it('movement ignores points that are not visible in both frames', () => {
    // A still body whose unseen ankles jump around, as the model guesses them.
    const jumpy = frames(10, FPS, (i) => {
      const p = unseen(pose('straight'), ANKLES)
      return { pose: p.map((pt, j) => (ANKLES.includes(j) ? { ...pt, x: pt.x + (i % 2) * 0.3 } : pt)) }
    })
    expect(movement(jumpy, FPS)).toBe(0)
  })

  it('movement is not raised by one jittery point while the body is still', () => {
    const wrist = frames(10, FPS, (i) => ({ pose: pose('straight').map((pt, j) => (j === 15 ? { ...pt, x: pt.x + (i % 2) * 0.3 } : pt)) }))
    expect(movement(wrist, FPS)).toBe(0)
  })

  it("movement leaves out the body model's rough finger points (the hand model measures hands)", () => {
    // Fingers 17–22, wrists and elbows all jitter: without the fingers, most limb points are still.
    const jitter = Array.from({ length: 10 }, (_, k) => 13 + k)
    const arms = frames(10, FPS, (i) => ({ pose: pose('straight').map((pt, j) => (jitter.includes(j) ? { ...pt, y: pt.y + (i % 2) * 0.2 } : pt)) }))
    expect(movement(arms, FPS)).toBe(0)
  })

  it('movement skips frames where the torso is not visible', () => {
    const noTorso = frames(10, FPS, (i) => ({ pose: unseen(pose('straight', 1, i * 0.01), [11, 12, 23, 24]) }))
    expect(movement(noTorso, FPS)).toBeNull()
  })
})

describe('legsDrawnUp', () => {
  it('is the share of pose frames with the knees drawn toward the tummy', () => {
    expect(legsDrawnUp(frames(10, FPS, () => ({ pose: pose('straight') })))).toBe(0)
    expect(legsDrawnUp(frames(10, FPS, () => ({ pose: pose('drawn-up') })))).toBe(1)
  })

  it('is null when no frame has a pose', () => {
    expect(legsDrawnUp(frames(10, FPS, () => ({})))).toBeNull()
  })
})

describe('movement', () => {
  it('is 0 for a still body', () => {
    expect(movement(frames(10, FPS, () => ({ pose: pose() })), FPS)).toBe(0)
  })

  it('grows when the body moves, whatever its size in the picture', () => {
    const moving = (scale: number) =>
      movement(
        frames(10, FPS, (i) => ({ pose: pose('straight', scale, (i % 2) * 0.01 * scale) })),
        FPS,
      )
    expect(moving(1)).toBeGreaterThan(0)
    expect(moving(2)).toBeCloseTo(moving(1)!, 2)
    expect(Math.abs(moving(2)! / moving(1)! - 1)).toBeLessThanOrEqual(0.01)
  })

  it('is null with fewer than two pose frames', () => {
    expect(movement(frames(10, FPS, (i) => (i === 0 ? { pose: pose() } : {})), FPS)).toBeNull()
  })
})
