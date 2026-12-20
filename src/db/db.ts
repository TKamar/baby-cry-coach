import Dexie, { type EntityTable } from 'dexie'
import type { NeedId } from '../engine/types'

/** All data lives on the phone (IndexedDB). Nothing is sent to a server. */

export interface Baby {
  id?: number
  name: string
  /** ISO date (yyyy-mm-dd). */
  birthDate: string
  /** ISO date, for premature babies. Age is then counted from this date. */
  dueDate?: string
}

export type LogKind = 'fed' | 'fellAsleep' | 'wokeUp' | 'diaper'

export interface LogEntry {
  id?: number
  kind: LogKind
  /** Epoch milliseconds. */
  at: number
}

export interface CrySession {
  id?: number
  at: number
  signs: string[]
  heardSound?: NeedId
  primary: NeedId
  secondary: NeedId
  confidence: number
  /** When the parent answered or skipped "did it help?". Unset = not asked yet. */
  feedbackAt?: number
  /** true = something helped, false = nothing helped, unset = skipped. */
  helped?: boolean
  /** The need that helped, when `helped` is true. */
  whatHelped?: NeedId
}

/** Small app state, kept in the database so "delete all data" resets it too. */
export interface Meta {
  key: 'onboardedAt'
  value: number
}

export const db = new Dexie('baby-cry-coach') as Dexie & {
  babies: EntityTable<Baby, 'id'>
  log: EntityTable<LogEntry, 'id'>
  sessions: EntityTable<CrySession, 'id'>
  meta: EntityTable<Meta, 'key'>
}

db.version(1).stores({
  babies: '++id',
  log: '++id, kind, at',
  sessions: '++id, at',
})

db.version(2).stores({
  meta: 'key',
})

export async function exportAll() {
  return {
    exportedAt: new Date().toISOString(),
    babies: await db.babies.toArray(),
    log: await db.log.toArray(),
    sessions: await db.sessions.toArray(),
    meta: await db.meta.toArray(),
  }
}

export async function deleteAll() {
  await db.delete()
  await db.open()
}
