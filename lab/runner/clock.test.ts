import { describe, expect, it } from 'vitest'
import { createClock } from './clock'

describe('createClock', () => {
  it('keeps timestamps increasing when a new segment restarts at 0', () => {
    const next = createClock()
    const stamps = [0, 100, 0, 50].map(next)
    for (let i = 1; i < stamps.length; i++) expect(stamps[i]).toBeGreaterThan(stamps[i - 1])
  })
})
