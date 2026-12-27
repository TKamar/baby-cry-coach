import { describe, expect, it } from 'vitest'
import { mixToMono } from './audio'

describe('mixToMono', () => {
  const left = Float32Array.from([1, 1])
  const right = Float32Array.from([0, 0])

  it('averages the channels', () => {
    expect(Array.from(mixToMono([left, right], 0, 2))).toEqual([0.5, 0.5])
  })

  it('clamps the range to the data', () => {
    expect(mixToMono([left, right], 1, 99)).toHaveLength(1)
  })

  it('returns nothing for an empty range or no channels', () => {
    expect(mixToMono([left, right], 2, 2)).toHaveLength(0)
    expect(mixToMono([], 0, 10)).toHaveLength(0)
  })
})
