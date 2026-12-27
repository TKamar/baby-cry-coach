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
  /**
   * A code for the baby's family (F1, F2…), shared by all its videos so the evaluation leaves out
   * a whole family at a time. The owner's own clips are F1. Says nothing else about the family.
   */
  family: string
  source: Source
  ageBand: AgeBand
  durationSec: number
  /** When it was added (epoch ms), to list videos in order. Never exported. */
  addedAt?: number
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

/** The length the app will analyse. */
export const SEGMENT_SEC = 10
/** A segment at the end of a video may be shorter, but not below this. */
export const MIN_SEGMENT_SEC = 8

/** A 10-second segment from `startSec`, or 8–10 seconds at the video's end. */
export function makeSegment(video: Video, startSec: number, adultInView: boolean): Segment {
  const lengthSec = Math.min(SEGMENT_SEC, video.durationSec - startSec)
  if (startSec < 0 || lengthSec < MIN_SEGMENT_SEC) {
    throw new RangeError(`A segment needs at least ${MIN_SEGMENT_SEC} seconds of video from its start.`)
  }
  return { videoId: video.id, startSec, lengthSec, adultInView, labels: {} }
}

/** Saved labels that may no longer change, so labelling stays blind to the scores. */
export class LabelsLockedError extends Error {
  constructor(who: Labeller) {
    super(who === 'A' ? 'These labels are locked: the segment has already been run.' : 'The second labeller already saved this segment.')
    this.name = 'LabelsLockedError'
  }
}

/** A copy of the segment with `who`'s labels. A is locked once the segment has a result; B after the first save. */
export function applyLabels(segment: Segment, who: Labeller, labels: LabelSet): Segment {
  if ((who === 'A' && segment.result !== undefined) || (who === 'B' && segment.labels.B !== undefined)) {
    throw new LabelsLockedError(who)
  }
  return { ...segment, labels: { ...segment.labels, [who]: labels } }
}

/** The family codes in use, in number order, and the code for a new family. F1 is the owner's. */
export function familyChoices(videos: Video[]): { existing: string[]; next: string } {
  const numbers = [...new Set(videos.map((v) => Number(v.family.slice(1))))].sort((a, b) => a - b)
  return { existing: numbers.map((n) => `F${n}`), next: `F${(numbers.at(-1) ?? 0) + 1}` }
}

/** A segment can be run once the owner has labelled it. */
export function canRun(segment: Segment): boolean {
  return segment.labels.A !== undefined
}

/**
 * Up to `n` baby-alone segments the owner labelled, for the second labeller: one per video in
 * order of first appearance, then a second round, and so on.
 */
export function pickForSecondLabeller(segments: Segment[], n = 10): Segment[] {
  const byVideo = new Map<string, Segment[]>()
  for (const s of segments) {
    if (s.adultInView || s.labels.A === undefined) continue
    byVideo.set(s.videoId, [...(byVideo.get(s.videoId) ?? []), s])
  }
  const picked: Segment[] = []
  for (let round = 0; picked.length < n; round++) {
    const inRound = [...byVideo.values()].flatMap((list) => (round < list.length ? [list[round]] : []))
    if (inRound.length === 0) break
    picked.push(...inRound.slice(0, n - picked.length))
  }
  return picked
}
