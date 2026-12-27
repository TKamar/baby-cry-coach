import { useState } from 'react'
import type { Segment } from '../model'
import { analyseSegment, createModels, type PoseSize } from '../runner/mediapipe'
import { closeVideo, openVideo } from '../runner/video'
import { errorText, panelClass } from './shared'

interface Timing {
  pose: PoseSize
  delegate: string
  face: number
  hands: number
  body: number
  totalSec: number
}

/** Times the models on the first 10 seconds of any video. Works on the phone; never hashes or stores anything. */
export function SpeedCheck() {
  const [timings, setTimings] = useState<Timing[]>([])
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  async function check(file: File | undefined) {
    if (!file) return
    setTimings([])
    setError('')
    try {
      setStatus('Opening the video…')
      const video = await openVideo(file)
      const segment: Segment = { videoId: 'speed-check', startSec: 0, lengthSec: Math.min(10, video.duration), adultInView: false, labels: {} }
      try {
        for (const pose of ['lite', 'full'] as const) {
          setStatus(`Loading the models (body model: ${pose})…`)
          const models = await createModels(pose)
          try {
            setStatus(`Analysing with the ${pose} body model…`)
            const started = performance.now()
            const { msPerFrame } = await analyseSegment(models, file, video, segment)
            const timing = {
              pose,
              delegate: models.delegate,
              face: msPerFrame.face,
              hands: msPerFrame.hands,
              body: msPerFrame.pose,
              totalSec: (performance.now() - started) / 1000,
            }
            setTimings((previous) => [...previous, timing])
          } finally {
            models.close()
          }
        }
        setStatus('Done.')
      } finally {
        closeVideo(video)
      }
    } catch (e) {
      setStatus('')
      setError(errorText(e))
    }
  }

  return (
    <section className={panelClass}>
      <h2 className="mb-2 font-semibold">Speed check</h2>
      <p className="mb-3 text-sm text-slate-400">
        Analyses the first 10 seconds of a video at 10 frames per second, with the light and the full body model. Nothing is saved.
      </p>
      <input
        type="file"
        accept="video/*"
        aria-label="Video file for the speed check"
        onChange={(e) => {
          void check(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {status && <p role="status" className="mt-2 text-sm">{status}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-rose-400">{error}</p>}
      {timings.length > 0 && (
        <table className="mt-3 text-sm">
          <thead className="text-slate-400">
            <tr>
              <th className="p-1 text-start">Body model</th>
              <th className="p-1 text-start">Runs on</th>
              <th className="p-1 text-start">Face</th>
              <th className="p-1 text-start">Hands</th>
              <th className="p-1 text-start">Body</th>
              <th className="p-1 text-start">Whole segment</th>
            </tr>
          </thead>
          <tbody>
            {timings.map((t) => (
              <tr key={t.pose} className="border-t border-slate-800">
                <td className="p-1">{t.pose}</td>
                <td className="p-1">{t.delegate}</td>
                <td className="p-1">{t.face.toFixed(0)} ms</td>
                <td className="p-1">{t.hands.toFixed(0)} ms</td>
                <td className="p-1">{t.body.toFixed(0)} ms</td>
                <td className="p-1">{t.totalSec.toFixed(1)} s</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
