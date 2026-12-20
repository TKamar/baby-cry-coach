import { personalWeights } from '../engine/personal'
import { db, type Baby } from './db'
import { feedbackHistory } from './followUp'

/** Weights learned from this baby's "did it help?" answers. */
export async function learnedWeights() {
  return personalWeights(feedbackHistory(await db.sessions.toArray()))
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Corrected age in days: from the due date if given (premature babies), otherwise from birth. */
export function ageInDays(baby: Baby, now = Date.now()): number {
  const from = Date.parse(baby.dueDate || baby.birthDate)
  return Math.max(0, Math.floor((now - from) / DAY_MS))
}

/** Reads the log and returns the context the engine uses. */
export async function logContext(now = Date.now()) {
  const lastFeed = await db.log.where('kind').equals('fed').last()
  const lastSleep = await db.log.where('kind').equals('fellAsleep').last()
  const lastWake = await db.log.where('kind').equals('wokeUp').last()

  const minutesSinceFeed = lastFeed ? Math.round((now - lastFeed.at) / 60000) : undefined
  // Awake only counts if the last wake-up came after the last time the baby fell asleep.
  const minutesAwake =
    lastWake && (!lastSleep || lastWake.at > lastSleep.at) ? Math.round((now - lastWake.at) / 60000) : undefined

  return { minutesSinceFeed, minutesAwake }
}
