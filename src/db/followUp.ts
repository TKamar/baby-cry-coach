import tuning from '../content/tuning.json'
import type { Feedback } from '../engine/personal'
import type { CrySession } from './db'

const MINUTE = 60_000
export const FOLLOW_UP_AFTER_MIN = tuning.followUp.afterMinutes
const EXPIRES_AFTER_MS = tuning.followUp.expiresAfterHours * 60 * MINUTE

/**
 * The session to ask "did it help?" about: the newest one without an answer that is
 * at least FOLLOW_UP_AFTER_MIN old and not yet expired. Pure, so it is easy to test.
 */
export function pendingFollowUp(sessions: CrySession[], now: number): CrySession | undefined {
  return sessions
    .filter((s) => s.feedbackAt === undefined)
    .filter((s) => now - s.at >= FOLLOW_UP_AFTER_MIN * MINUTE && now - s.at <= EXPIRES_AFTER_MS)
    .sort((a, b) => b.at - a.at)[0]
}

/** Answered sessions as engine feedback, oldest first. Skipped questions are left out. */
export function feedbackHistory(sessions: CrySession[]): Feedback[] {
  return sessions
    .filter((s) => s.helped !== undefined)
    .sort((a, b) => a.at - b.at)
    .map((s) => ({ predicted: s.primary, helped: s.helped ? (s.whatHelped ?? s.primary) : null }))
}
