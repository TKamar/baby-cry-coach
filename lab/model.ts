// Data of the stage 0 lab: videos, segments, labels and results. Stored only in the lab's
// own IndexedDB on the owner's computer; the export (analysis/export.ts) renumbers everything.
import type { FoundRates, SensorSignId, SignScores } from '../src/sensors'

export type Source = 'own' | 'friend'
export type AgeBand = '0-3' | '3-6' | '6-12'
export type SignLabel = 'present' | 'absent' | 'cant-see'
/** A: the owner, whose labels decide the outcomes. B: the second labeller, for agreement only. */
export type Labeller = 'A' | 'B'

export interface LabelSet {
  signs: Record<SensorSignId, SignLabel>
  crying: boolean
}

export interface Video {
  /** SHA-256 hex of the file, so a reopened file finds its labels. Never exported. */
  id: string
  source: Source
  ageBand: AgeBand
  durationSec: number
}

export interface SegmentResult {
  /** Sign scores at 10 fps and at 5 fps (every other frame). */
  scores: { 10: SignScores; 5: SignScores }
  /** At 10 fps. */
  found: FoundRates
  cry: number | null
  loudnessDb: { median: number; max: number } | null
  msPerFrame: { face: number; hands: number; pose: number }
}

export interface Segment {
  id?: number
  videoId: string
  startSec: number
  lengthSec: number
  adultInView: boolean
  labels: Partial<Record<Labeller, LabelSet>>
  result?: SegmentResult
}
