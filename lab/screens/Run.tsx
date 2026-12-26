import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { labDb } from '../db'
import { canRun, type Segment } from '../model'
import { analyseSegment, createModels, type Models } from '../runner/mediapipe'
import { closeVideo, openVideo } from '../runner/video'
import { buttonClass, errorText, panelClass, quietButtonClass, seconds, videoNames, type OpenFiles } from './shared'

/** Runs the models on labelled segments whose video is open. Shows progress, never scores. */
export function Run({ files }: { files: OpenFiles }) {
  const segments = useLiveQuery(() => labDb.segments.toArray(), []) ?? []
  const videos = useLiveQuery(() => labDb.videos.toArray(), []) ?? []
  const names = videoNames(videos)
  const models = useRef<Models | null>(null)
  const [delegate, setDelegate] = useState<string>()
  const [status, setStatus] = useState('')
  const [running, setRunning] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  useEffect(() => () => models.current?.close(), [])

  const ready = segments.filter((s) => canRun(s) && !s.result && files.has(s.videoId))
  const unlabelled = segments.filter((s) => !canRun(s)).length
  const waiting = segments.filter((s) => canRun(s) && !s.result && !files.has(s.videoId)).length
  const finished = segments.filter((s) => s.result)

  async function run(list: Segment[]) {
    setRunning(true)
    setErrors([])
    const problems: string[] = []
    try {
      if (!models.current) setStatus('Loading the models…')
      const active = (models.current ??= await createModels('full'))
      setDelegate(active.delegate)
      const byVideo = new Map<string, Segment[]>()
      for (const s of list) byVideo.set(s.videoId, [...(byVideo.get(s.videoId) ?? []), s])
      let done = 0
      for (const [videoId, group] of byVideo) {
        const file = files.get(videoId)!
        let video: HTMLVideoElement
        try {
          video = await openVideo(file)
        } catch (e) {
          problems.push(`${names.get(videoId)}: ${errorText(e)}`)
          done += group.length
          continue
        }
        try {
          for (const segment of group) {
            setStatus(`Running segment ${++done} of ${list.length}…`)
            try {
              const result = await analyseSegment(active, file, video, segment)
              await labDb.segments.update(segment.id!, { result })
            } catch (e) {
              problems.push(`#${segment.id}: ${errorText(e)}`)
            }
          }
        } finally {
          closeVideo(video)
        }
      }
      setStatus(`Done: ${list.length - problems.length} of ${list.length} segments run.`)
    } catch (e) {
      problems.push(errorText(e))
      setStatus('Stopped.')
    } finally {
      setErrors(problems)
      setRunning(false)
    }
  }

  return (
    <div className="space-y-4">
      <section className={panelClass}>
        <h2 className="mb-2 font-semibold">Run the models</h2>
        <p className="text-sm text-slate-400">
          {ready.length} ready · {waiting} labelled but their video is not open · {unlabelled} not labelled yet · {finished.length} run
        </p>
        <button className={`${buttonClass} mt-3`} disabled={running || ready.length === 0} onClick={() => void run(ready)}>
          Run {ready.length} segment{ready.length === 1 ? '' : 's'}
        </button>
        {delegate && <p className="mt-2 text-sm text-slate-400">Models run on the {delegate}.</p>}
        {status && <p role="status" className="mt-2 text-sm">{status}</p>}
        {errors.map((e) => (
          <p key={e} role="alert" className="mt-1 text-sm text-rose-400">{e}</p>
        ))}
      </section>

      {finished.length > 0 && (
        <section className={panelClass}>
          <h2 className="mb-2 font-semibold">Already run</h2>
          <ul className="space-y-1 text-sm">
            {finished.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3">
                <span>
                  {names.get(s.videoId)} #{s.id}, {seconds(s.startSec)}
                </span>
                <button className={quietButtonClass} disabled={running || !files.has(s.videoId)} onClick={() => void run([s])}>
                  Run again
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
