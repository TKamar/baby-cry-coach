import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import signsData from '../../src/content/signs.json'
import { SENSOR_SIGN_IDS, type SensorSignId } from '../../src/sensors'
import { labDb } from '../db'
import { applyLabels, pickForSecondLabeller, type LabelSet, type Labeller, type Segment, type SignLabel } from '../model'
import { buttonClass, errorText, panelClass, quietButtonClass, seconds, objectUrl, videoNames, type OpenFiles } from './shared'

const SIGN_TEXT = new Map(signsData.signs.map((s) => [s.id, s.label.en]))
const CHOICES: { value: SignLabel; text: string }[] = [
  { value: 'present', text: 'Present' },
  { value: 'absent', text: 'Absent' },
  { value: 'cant-see', text: "Can't see" },
]

interface Props {
  who: Labeller
  files: OpenFiles
}

/** Plays a segment on a loop between its start and end. */
function SegmentPlayer({ file, segment }: { file: File; segment: Segment }) {
  const url = objectUrl(file)
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current
    if (!video || !url) return
    const start = segment.startSec
    const end = segment.startSec + segment.lengthSec
    const toStart = () => {
      video.currentTime = start
    }
    const keepInside = () => {
      if (video.currentTime >= end || video.currentTime < start - 0.25) video.currentTime = start
    }
    video.addEventListener('loadedmetadata', toStart)
    video.addEventListener('timeupdate', keepInside)
    return () => {
      video.removeEventListener('loadedmetadata', toStart)
      video.removeEventListener('timeupdate', keepInside)
    }
  }, [url, segment.startSec, segment.lengthSec])
  return <video ref={ref} src={url} controls className="max-h-[50vh] w-full rounded bg-black" />
}

/**
 * Blind labelling. A sees every segment and can relabel until it has been run; B sees only the
 * segments picked for them, never A's labels, and their labels lock on save. No scores here.
 */
export function Label({ who, files }: Props) {
  const segments = useLiveQuery(() => labDb.segments.toArray(), []) ?? []
  const videos = useLiveQuery(() => labDb.videos.toArray(), []) ?? []
  const names = videoNames(videos)
  const list = who === 'A' ? segments : pickForSecondLabeller(segments)
  const [selectedId, setSelectedId] = useState<number>()
  const segment = list.find((s) => s.id === selectedId)
  const [draft, setDraft] = useState<Partial<Record<SensorSignId, SignLabel>>>({})
  const [crying, setCrying] = useState<boolean>()
  const [message, setMessage] = useState('')

  /** Opens a segment with A's own earlier labels (B always starts empty). The App keys this screen on the labeller. */
  function select(s: Segment) {
    const own = who === 'A' ? s.labels.A : undefined
    setSelectedId(s.id)
    setDraft(own ? { ...own.signs } : {})
    setCrying(own?.crying)
    setMessage('')
  }

  const lockedFor = (s: Segment) => (who === 'A' ? s.result !== undefined : s.labels.B !== undefined)
  const done = (s: Segment) => (who === 'A' ? s.labels.A !== undefined : s.labels.B !== undefined)
  const complete = SENSOR_SIGN_IDS.every((id) => draft[id]) && crying !== undefined

  async function save() {
    if (!segment || !complete) return
    try {
      const labels: LabelSet = { signs: draft as Record<SensorSignId, SignLabel>, crying: crying! }
      await labDb.segments.put(applyLabels(segment, who, labels))
      setMessage('Saved.')
    } catch (e) {
      setMessage(errorText(e))
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
      <section className={panelClass}>
        <h2 className="mb-2 font-semibold">{who === 'A' ? 'Segments' : 'Your segments'}</h2>
        {list.length === 0 && <p className="text-sm text-slate-400">Nothing to label yet.</p>}
        <ul className="space-y-1 text-sm">
          {list.map((s) => (
            <li key={s.id}>
              <button className={`w-full text-start ${s.id === selectedId ? buttonClass : quietButtonClass}`} onClick={() => select(s)}>
                {names.get(s.videoId) ?? '?'} #{s.id}, {seconds(s.startSec)}
                <span className="ms-2 text-slate-400">{lockedFor(s) ? 'locked' : done(s) ? 'labelled' : 'to do'}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {segment && (
        <section className={`${panelClass} space-y-4`}>
          {files.has(segment.videoId) ? (
            <SegmentPlayer file={files.get(segment.videoId)!} segment={segment} />
          ) : (
            <p className="text-sm text-amber-300">
              {who === 'A' ? 'Open this video on the Videos screen first.' : 'Ask the owner to open this video first.'}
            </p>
          )}

          {lockedFor(segment) ? (
            <p className="text-sm text-slate-300">
              {who === 'A' ? 'Locked: this segment has been run, so its labels can no longer change.' : 'Saved. Thank you.'}
            </p>
          ) : (
            <>
              <fieldset className="space-y-2">
                <legend className="mb-1 font-semibold">Which signs do you see in this segment?</legend>
                {SENSOR_SIGN_IDS.map((id) => (
                  <div key={id} role="radiogroup" aria-label={SIGN_TEXT.get(id) ?? id} className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="w-72" aria-hidden="true">{SIGN_TEXT.get(id) ?? id}</span>
                    {CHOICES.map((choice) => (
                      <label key={choice.value} className="flex items-center gap-1">
                        <input
                          type="radio"
                          name={id}
                          checked={draft[id] === choice.value}
                          onChange={() => setDraft({ ...draft, [id]: choice.value })}
                        />
                        {choice.text}
                      </label>
                    ))}
                  </div>
                ))}
              </fieldset>
              <button
                className={quietButtonClass}
                onClick={() => setDraft(Object.fromEntries(SENSOR_SIGN_IDS.map((id) => [id, draft[id] ?? 'absent'])))}
              >
                Mark the unanswered signs absent
              </button>
              <fieldset className="flex items-center gap-4 text-sm">
                <legend className="mb-1 font-semibold">Is the baby crying?</legend>
                <label className="flex items-center gap-1">
                  <input type="radio" name="crying" checked={crying === true} onChange={() => setCrying(true)} /> Yes
                </label>
                <label className="flex items-center gap-1">
                  <input type="radio" name="crying" checked={crying === false} onChange={() => setCrying(false)} /> No (fussing)
                </label>
              </fieldset>
              <div className="flex items-center gap-3">
                <button className={buttonClass} disabled={!complete} onClick={() => void save()}>
                  Save labels
                </button>
                {who === 'B' && <span className="text-sm text-slate-400">You can't change them after saving.</span>}
              </div>
            </>
          )}
          {message && <p role="status" className="text-sm text-slate-300">{message}</p>}
        </section>
      )}
    </div>
  )
}
