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
  /** Filled in by the "did it help?" follow-up (not built yet). */
  helped?: boolean
  whatHelped?: NeedId
}

export const db = new Dexie('baby-cry-coach') as Dexie & {
  babies: EntityTable<Baby, 'id'>
  log: EntityTable<LogEntry, 'id'>
  sessions: EntityTable<CrySession, 'id'>
}

db.version(1).stores({
  babies: '++id',
  log: '++id, kind, at',
  sessions: '++id, at',
})

export async function exportAll() {
  return {
    exportedAt: new Date().toISOString(),
    babies: await db.babies.toArray(),
    log: await db.log.toArray(),
    sessions: await db.sessions.toArray(),
  }
}

export async function deleteAll() {
  await db.delete()
  await db.open()
}
