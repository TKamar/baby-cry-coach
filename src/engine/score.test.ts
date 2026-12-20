import { describe, expect, it } from 'vitest'
import { scoreNeeds } from './score'
import { actionSteps } from '../content'
import { NEED_IDS } from './types'
import redFlags from '../content/redFlags.json'

const NEWBORN = 25 // days, outside growth-spurt windows

describe('scoreNeeds', () => {
  it('returns emergency for every red flag, whatever else is going on', () => {
    for (const flag of redFlags.redFlags) {
      const r = scoreNeeds({ ageDays: NEWBORN, heardSound: 'hunger', signs: ['sucking'], redFlags: [flag.id] })
      expect(r.kind).toBe('emergency')
    }
  })

  it('follows the heard sound when there is no other information', () => {
    for (const need of NEED_IDS) {
      const r = scoreNeeds({ ageDays: NEWBORN, heardSound: need })
      expect(r.kind === 'needs' && r.primary).toBe(need)
    }
  })

  it('picks tiredness from an oval mouth, eye rubbing and a long wake time', () => {
    const r = scoreNeeds({ ageDays: NEWBORN, minutesAwake: 90, signs: ['oval_mouth', 'eye_rubbing'] })
    expect(r.kind === 'needs' && r.primary).toBe('tired')
  })

  it('combines tiredness and gas (the "tiger in the tree" case)', () => {
    const r = scoreNeeds({ ageDays: NEWBORN, heardSound: 'tired', signs: ['legs_drawn_up', 'clenched_fists'] })
    expect(r.kind).toBe('needs')
    if (r.kind !== 'needs') return
    expect(new Set([r.primary, r.secondary])).toEqual(new Set(['tired', 'gas']))
  })

  it('suspects a burp right after a feed', () => {
    const r = scoreNeeds({ ageDays: NEWBORN, minutesSinceFeed: 10, signs: ['during_or_after_feed'] })
    expect(r.kind === 'needs' && r.primary).toBe('burp')
  })

  it('raises hunger when the usual feeding interval has passed', () => {
    const r = scoreNeeds({ ageDays: NEWBORN, minutesSinceFeed: 200 })
    expect(r.kind === 'needs' && r.primary).toBe('hunger')
  })

  it('has zero confidence when nothing is known', () => {
    const r = scoreNeeds({ ageDays: NEWBORN })
    expect(r.kind === 'needs' && r.confidence).toBe(0)
  })
})

describe('content', () => {
  it('has action steps for all 25 combinations in both languages', () => {
    for (const p of NEED_IDS) {
      for (const s of NEED_IDS) {
        const steps = actionSteps(p, s)
        expect(steps.length).toBeGreaterThan(0)
        for (const step of steps) {
          expect(step.he.trim()).not.toBe('')
          expect(step.en.trim()).not.toBe('')
        }
      }
    }
  })
})
