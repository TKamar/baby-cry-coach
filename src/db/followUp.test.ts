import { describe, expect, it } from 'vitest'
import type { CrySession } from './db'
import { feedbackHistory, FOLLOW_UP_AFTER_MIN, pendingFollowUp } from './followUp'

const MIN = 60_000
const NOW = 1_800_000_000_000

function session(minutesAgo: number, extra: Partial<CrySession> = {}): CrySession {
  return {
    id: minutesAgo,
    at: NOW - minutesAgo * MIN,
    signs: [],
    primary: 'hunger',
    secondary: 'tired',
    confidence: 0.5,
    ...extra,
  }
}

describe('pendingFollowUp', () => {
  it('waits until the follow-up time has passed', () => {
    expect(pendingFollowUp([session(FOLLOW_UP_AFTER_MIN - 1)], NOW)).toBeUndefined()
    expect(pendingFollowUp([session(FOLLOW_UP_AFTER_MIN)], NOW)?.id).toBe(FOLLOW_UP_AFTER_MIN)
  })

  it('skips answered and very old sessions', () => {
    expect(pendingFollowUp([session(20, { feedbackAt: NOW })], NOW)).toBeUndefined()
    expect(pendingFollowUp([session(24 * 60)], NOW)).toBeUndefined()
  })

  it('asks about the newest unanswered session', () => {
    expect(pendingFollowUp([session(60), session(15), session(30)], NOW)?.id).toBe(15)
  })
})

describe('feedbackHistory', () => {
  it('turns answers into engine feedback, oldest first, without skipped ones', () => {
    const history = feedbackHistory([
      session(10, { helped: true, whatHelped: 'gas' }),
      session(30, { helped: false }),
      session(20, { feedbackAt: NOW }), // skipped
      session(40, { helped: true }), // older data without whatHelped: the main need helped
    ])
    expect(history).toEqual([
      { predicted: 'hunger', helped: 'hunger' },
      { predicted: 'hunger', helped: null },
      { predicted: 'hunger', helped: 'gas' },
    ])
  })
})
