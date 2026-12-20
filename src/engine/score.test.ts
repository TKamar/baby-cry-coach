import { describe, expect, it } from 'vitest'
import { scoreNeeds } from './score'
import { actionSteps, milestonesFor, safeSleepTips } from '../content'
import { NEED_IDS } from './types'
import { personalWeights } from './personal'
import { ageBand, weekInfo } from './age'
import redFlags from '../content/redFlags.json'
import tuning from '../content/tuning.json'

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

  it('lets personal weights tip a close call and explains why', () => {
    // Gas and tiredness signs, equally strong without personal weights.
    const input = { ageDays: NEWBORN, signs: ['yawning', 'legs_drawn_up'] }
    const base = scoreNeeds(input)
    expect(base.kind === 'needs' && base.primary).toBe('gas')
    const r = scoreNeeds({ ...input, personalWeights: { tired: 1.4 } })
    expect(r.kind === 'needs' && r.primary).toBe('tired')
    expect(r.kind === 'needs' && r.reasons).toContainEqual({ kind: 'personal', need: 'tired' })
  })

  it('still returns emergency for red flags when personal weights exist', () => {
    const r = scoreNeeds({ ageDays: NEWBORN, redFlags: ['breathing'], personalWeights: { hunger: 2 } })
    expect(r.kind).toBe('emergency')
  })
})

describe('personalWeights', () => {
  it('is empty with no feedback', () => {
    expect(personalWeights([])).toEqual({})
  })

  it('raises the need that helped', () => {
    const w = personalWeights([{ predicted: 'tired', helped: 'tired' }])
    expect(w.tired).toBeCloseTo(tuning.personal.up)
    expect(w.hunger).toBeUndefined()
  })

  it('lowers the suggested need when a different need helped', () => {
    const w = personalWeights([{ predicted: 'hunger', helped: 'gas' }])
    expect(w.gas).toBeGreaterThan(1)
    expect(w.hunger).toBeLessThan(1)
  })

  it('learns nothing from "nothing helped"', () => {
    expect(personalWeights([{ predicted: 'hunger', helped: null }])).toEqual({})
  })

  it('stays within the min and max bounds', () => {
    const many = Array.from({ length: 200 }, () => ({ predicted: 'hunger' as const, helped: 'gas' as const }))
    const w = personalWeights(many)
    expect(w.gas).toBeLessThanOrEqual(tuning.personal.max)
    expect(w.hunger).toBeGreaterThanOrEqual(tuning.personal.min)
  })

  it('only counts the most recent answers', () => {
    const old = Array.from({ length: tuning.personal.window }, () => ({
      predicted: 'hunger' as const,
      helped: 'hunger' as const,
    }))
    const recent = Array.from({ length: tuning.personal.window }, () => ({
      predicted: 'tired' as const,
      helped: 'tired' as const,
    }))
    const w = personalWeights([...old, ...recent])
    expect(w.hunger).toBeUndefined()
    expect(w.tired).toBeGreaterThan(1)
  })
})

describe('weekInfo', () => {
  it('counts weeks from 1', () => {
    expect(weekInfo(0).week).toBe(1)
    expect(weekInfo(6).week).toBe(1)
    expect(weekInfo(7).week).toBe(2)
  })

  it('takes wake window and feed interval from the age band', () => {
    expect(weekInfo(10).wakeWindowMin).toBe(ageBand(10).wakeWindowMin)
    expect(weekInfo(200).feedIntervalMin).toBe(ageBand(200).feedIntervalMin)
  })

  it('flags a growth spurt now, soon, or not at all', () => {
    expect(weekInfo(40).growthSpurt).toBe('now')
    expect(weekInfo(80).growthSpurt).toBe('soon')
    expect(weekInfo(60).growthSpurt).toBeUndefined()
  })
})

describe('content', () => {
  it('has milestones for every age, in both languages', () => {
    for (const weeks of [0, 5, 8, 20, 30, 45, 60, 120]) {
      const items = milestonesFor(weeks)
      expect(items.length).toBeGreaterThan(0)
      for (const item of items) {
        expect(item.he.trim()).not.toBe('')
        expect(item.en.trim()).not.toBe('')
      }
    }
  })

  it('has safe-sleep tips in both languages', () => {
    expect(safeSleepTips.length).toBeGreaterThan(0)
    for (const tip of safeSleepTips) {
      expect(tip.he.trim()).not.toBe('')
      expect(tip.en.trim()).not.toBe('')
    }
  })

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
