// The only stage 0 data that may enter the repository: numbers and labels, with videos and
// segments renumbered. No file hash, name or path ever goes in.
import type { AgeBand, LabelSet, Labeller, Segment, SegmentResult, Source, Video } from '../model'
import { agreement, evaluateAll, type AgreementRow, type EvaluationRow } from './evaluate'

export interface ExportedSegment {
  id: string
  video: string
  source: Source
  ageBand: AgeBand
  lengthSec: number
  adultInView: boolean
  labels: Partial<Record<Labeller, LabelSet>>
  result: SegmentResult
}

export interface ResultsExport {
  version: 1
  /** ISO date (yyyy-mm-dd). */
  createdOn: string
  segmentSec: 10
  fps: [10, 5]
  segments: ExportedSegment[]
  /** Segments left out because they were never run (or their video is gone). */
  skipped: number
  evaluation: EvaluationRow[]
  agreement: AgreementRow[]
}

const code = (prefix: string, n: number) => `${prefix}${String(n).padStart(2, '0')}`

export function buildExport(videos: Video[], segments: Segment[], createdOn: string): ResultsExport {
  const videoById = new Map(videos.map((v) => [v.id, v]))
  const runnable = segments.filter((s) => s.result !== undefined && videoById.has(s.videoId))
  const videoCodes = new Map<string, string>()
  const exported = runnable.map((s, i): ExportedSegment => {
    if (!videoCodes.has(s.videoId)) videoCodes.set(s.videoId, code('V', videoCodes.size + 1))
    const video = videoById.get(s.videoId)!
    return {
      id: code('S', i + 1),
      video: videoCodes.get(s.videoId)!,
      source: video.source,
      ageBand: video.ageBand,
      lengthSec: s.lengthSec,
      adultInView: s.adultInView,
      labels: s.labels,
      result: s.result!,
    }
  })
  return {
    version: 1,
    createdOn,
    segmentSec: 10,
    fps: [10, 5],
    segments: exported,
    skipped: segments.length - runnable.length,
    evaluation: evaluateAll(runnable),
    agreement: agreement(runnable),
  }
}
