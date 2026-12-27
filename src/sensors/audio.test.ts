import { describe, expect, it } from 'vitest'
import { cryPerSecond, cryScore, loudnessDb } from './audio'

describe('cryPerSecond', () => {
  it('keeps the highest score of the windows that start in each second', () => {
    const windows = [
      { timestampMs: 0, score: 0.1 },
      { timestampMs: 500, score: 0.6 },
      { timestampMs: 975, score: 0.3 },
      { timestampMs: 1950, score: 0.9 },
    ]
    expect(cryPerSecond(windows, 3)).toEqual([0.6, 0.9, 0])
  })
})

describe('cryScore', () => {
  it('is the share of seconds at or above the cry level', () => {
    expect(cryScore([0.1, 0.2, 0.5, 0])).toBe(0.5)
  })

  it('is null without any seconds', () => {
    expect(cryScore([])).toBeNull()
  })
})

describe('loudnessDb', () => {
  const sampleRate = 16000

  it('gives about −3 dBFS per second for a full-scale sine', () => {
    const sine = Float32Array.from({ length: sampleRate }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / sampleRate))
    const [db] = loudnessDb(sine, sampleRate)
    expect(Math.abs(db + 3)).toBeLessThanOrEqual(0.1)
  })

  it('floors silence at −100', () => {
    expect(loudnessDb(new Float32Array(sampleRate), sampleRate)).toEqual([-100])
  })

  it('reports whole seconds only', () => {
    expect(loudnessDb(new Float32Array(sampleRate * 2.5), sampleRate)).toHaveLength(2)
  })
})
