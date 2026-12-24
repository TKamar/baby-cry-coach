import { describe, expect, it } from 'vitest'
import { legsDrawnUp, movement } from './body'
import { frames, pose } from './testing'

const FPS = 10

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
