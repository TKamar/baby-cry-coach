import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { deleteAllLabData, deleteVideo, labDb } from '../db'
import { hashFile } from '../hash'
import { familyChoices, makeSegment, type AgeBand, type Source, type Video } from '../model'
import { closeVideo, openVideo } from '../runner/video'
import { buttonClass, errorText, panelClass, quietButtonClass, seconds, objectUrl, videoNames, type OpenFiles } from './shared'

interface Props {
  files: OpenFiles
  openFile: (id: string, file: File) => void
}

/** Open videos (kept in memory for this session only), describe them, and mark 10-second segments. */
export function Videos({ files, openFile }: Props) {
  const videos = useLiveQuery(() => labDb.videos.toArray(), []) ?? []
  const segments = useLiveQuery(() => labDb.segments.toArray(), []) ?? []
  const names = videoNames(videos)
  const [selected, setSelected] = useState<string>()
  const [pending, setPending] = useState<{ id: string; durationSec: number }>()
  const [source, setSource] = useState<Source>('own')
  const [familyChoice, setFamilyChoice] = useState('F1')
  const [ageBand, setAgeBand] = useState<AgeBand>('0-3')
  const [adultInView, setAdultInView] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const player = useRef<HTMLVideoElement>(null)
  const url = objectUrl(selected ? files.get(selected) : undefined)
  const video = videos.find((v) => v.id === selected)
  const families = familyChoices(videos)
  // A choice whose last video was deleted falls back to a new family.
  const family = [...families.existing, families.next].includes(familyChoice) ? familyChoice : families.next

  async function choose(file: File | undefined) {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      const id = await hashFile(file)
      const element = await openVideo(file)
      const durationSec = element.duration
      closeVideo(element)
      openFile(id, file)
      if (await labDb.videos.get(id)) {
        setSelected(id)
        setPending(undefined)
      } else {
        setPending({ id, durationSec })
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function saveVideo() {
    if (!pending) return
    const record: Video = { id: pending.id, family, source, ageBand, durationSec: pending.durationSec, addedAt: Date.now() }
    await labDb.videos.add(record)
    setSelected(pending.id)
    setPending(undefined)
  }

  async function removeVideo(id: string, name: string) {
    if (!window.confirm(`Delete ${name} and all its segments, labels and results? This cannot be undone.`)) return
    await deleteVideo(id)
    if (selected === id) setSelected(undefined)
  }

  async function removeEverything() {
    if (!window.confirm('Delete every video, segment, label and result in the lab? This cannot be undone.')) return
    await deleteAllLabData()
    setSelected(undefined)
    setPending(undefined)
  }

  async function addSegment() {
    if (!video || !player.current) return
    setError('')
    try {
      const start = Math.floor(player.current.currentTime * 10) / 10
      await labDb.segments.add(makeSegment(video, start, adultInView))
    } catch (e) {
      setError(errorText(e))
    }
  }

  return (
    <div className="space-y-4">
      <section className={panelClass}>
        <h2 className="mb-2 font-semibold">Open a video</h2>
        <p className="mb-3 text-sm text-slate-400">
          The file stays on this computer. The lab keeps only a fingerprint of it, your labels and the scores.
        </p>
        <input
          type="file"
          accept="video/*"
          aria-label="Video file"
          disabled={busy}
          onChange={(e) => {
            void choose(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        {busy && <p className="mt-2 text-sm text-slate-400">Reading the file…</p>}
        {error && <p role="alert" className="mt-2 text-sm text-rose-400">{error}</p>}
        {pending && (
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="text-sm">
              Source
              <select className="ms-2 rounded bg-slate-800 p-1" value={source} onChange={(e) => setSource(e.target.value as Source)}>
                <option value="own">Own</option>
                <option value="friend">Friend</option>
              </select>
            </label>
            <label className="text-sm">
              Family
              <select className="ms-2 rounded bg-slate-800 p-1" value={family} onChange={(e) => setFamilyChoice(e.target.value)}>
                {families.existing.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
                <option value={families.next}>New family ({families.next})</option>
              </select>
            </label>
            <label className="text-sm">
              Baby's age
              <select className="ms-2 rounded bg-slate-800 p-1" value={ageBand} onChange={(e) => setAgeBand(e.target.value as AgeBand)}>
                <option value="0-3">0–3 months</option>
                <option value="3-6">3–6 months</option>
                <option value="6-12">6–12 months</option>
              </select>
            </label>
            <button className={buttonClass} onClick={() => void saveVideo()}>
              Save video ({seconds(pending.durationSec)})
            </button>
            <p className="w-full text-sm text-slate-400">
              Every video of the same baby gets the same family code; all your own clips are F1. The results never judge a
              family with what was learned from its own videos. The code says nothing else about the family.
            </p>
          </div>
        )}
      </section>

      <section className={panelClass}>
        <h2 className="mb-2 font-semibold">Videos</h2>
        {videos.length === 0 ? (
          <p className="text-sm text-slate-400">No videos yet.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {[...names.entries()].map(([id, name]) => {
              const v = videos.find((x) => x.id === id)!
              const count = segments.filter((s) => s.videoId === id).length
              return (
                <li key={id} className="flex flex-wrap items-center gap-3">
                  <button className={selected === id ? buttonClass : quietButtonClass} disabled={!files.has(id)} onClick={() => setSelected(id)}>
                    {name}
                  </button>
                  <span>
                    {v.family}, {v.source}, {v.ageBand} months, {seconds(v.durationSec)}, {count} segment{count === 1 ? '' : 's'}
                  </span>
                  {!files.has(id) && <span className="text-slate-500">open the file again to use it</span>}
                  <button className={`${quietButtonClass} ms-auto`} onClick={() => void removeVideo(id, name)}>
                    Delete {name}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <p className="mt-3 text-sm text-slate-400">
          A family that withdraws: open one of their videos to see its family code, then delete every video with that code. Their
          labels and scores go with them.
        </p>
      </section>

      {video && url && (
        <section className={panelClass}>
          <h2 className="mb-2 font-semibold">{names.get(video.id)}: mark segments</h2>
          <video ref={player} src={url} controls className="max-h-[50vh] w-full rounded bg-black" />
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <label className="text-sm">
              <input type="checkbox" className="me-2" checked={adultInView} onChange={(e) => setAdultInView(e.target.checked)} />
              An adult's face, body or hands are in view
            </label>
            <button className={buttonClass} onClick={() => void addSegment()}>
              Add a 10-second segment from here
            </button>
          </div>
          <ul className="mt-3 space-y-1 text-sm">
            {segments
              .filter((s) => s.videoId === video.id)
              .map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3">
                  <span>
                    #{s.id}: {seconds(s.startSec)} – {seconds(s.startSec + s.lengthSec)}
                    {s.adultInView ? ', adult in view' : ''}
                    {s.labels.A ? ', labelled' : ''}
                    {s.result ? ', run' : ''}
                  </span>
                  {!s.labels.A && !s.labels.B && (
                    <button className={quietButtonClass} onClick={() => void labDb.segments.delete(s.id!)}>
                      Remove
                    </button>
                  )}
                </li>
              ))}
          </ul>
        </section>
      )}

      {videos.length > 0 && (
        <section className={panelClass}>
          <h2 className="mb-2 font-semibold">End of Stage 0</h2>
          <p className="mb-3 text-sm text-slate-400">After exporting the results, delete everything the lab keeps.</p>
          <button className={quietButtonClass} onClick={() => void removeEverything()}>
            Delete all lab data
          </button>
        </section>
      )}
    </div>
  )
}
