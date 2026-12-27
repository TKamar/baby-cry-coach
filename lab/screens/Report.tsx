import { useLiveQuery } from 'dexie-react-hooks'
import signsData from '../../src/content/signs.json'
import { agreement, evaluateAll, type Outcome, type Rates } from '../analysis/evaluate'
import { buildExport } from '../analysis/export'
import { foundSummary } from '../analysis/summary'
import { labDb } from '../db'
import { buttonClass, panelClass } from './shared'

const SIGN_TEXT = new Map<string, string>([...signsData.signs.map((s) => [s.id, s.label.en] as const), ['crying', 'Crying (sound)']])
const OUTCOME_STYLE: Record<Outcome, string> = {
  camera: 'bg-emerald-800 text-emerald-100',
  confirm: 'bg-amber-800 text-amber-100',
  ask: 'bg-slate-700 text-slate-100',
  'not-enough-clips': 'text-slate-400',
}

const percent = (rate: number, count: number) => (count === 0 ? '—' : `${Math.round(rate * 100)}%`)
const pair = (r: Rates | null) => (r ? `${percent(r.caught, r.present)} / ${percent(r.quiet, r.absent)}` : '—')
const mean = (values: number[]) => (values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length)

/** The outcome per sign, found rates, timing and agreement; and the numbers-only export. */
export function Report() {
  const segments = useLiveQuery(() => labDb.segments.toArray(), []) ?? []
  const videos = useLiveQuery(() => labDb.videos.toArray(), []) ?? []
  const rows = evaluateAll(segments, videos)
  const agree = agreement(segments)
  const run = segments.flatMap((s) => (s.result ? [s.result] : []))
  const found = foundSummary(segments)

  function download() {
    const data = buildExport(videos, segments, new Date().toISOString().slice(0, 10))
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'results.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <section className={panelClass}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Outcome per sign</h2>
          <button className={buttonClass} disabled={run.length === 0} onClick={download}>
            Export results
          </button>
        </div>
        <p className="mb-3 text-sm text-slate-400">
          {run.length} segments run. Caught: share of segments with the sign that the model caught. Quiet: share without it where
          the model stayed quiet. Camera ≥ 75% on both, confirm ≥ 60% on both; at least 5 segments with and 5 without, each from 3
          families. Each family is judged with a cut-off learned only from the other families.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead className="text-slate-400">
              <tr>
                <th className="p-1 text-start">Sign</th>
                <th className="p-1 text-start">fps</th>
                <th className="p-1 text-start">Outcome</th>
                <th className="p-1 text-start">Caught / quiet</th>
                <th className="p-1 text-start">With (families)</th>
                <th className="p-1 text-start">Without (families)</th>
                <th className="p-1 text-start">Crying only</th>
                <th className="p-1 text-start">Adult in view</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.sign}-${r.fps}`} className="border-t border-slate-800">
                  <td className="p-1">{SIGN_TEXT.get(r.sign) ?? r.sign}</td>
                  <td className="p-1">{r.fps ?? '—'}</td>
                  <td className="p-1">
                    <span className={`rounded px-2 py-0.5 ${OUTCOME_STYLE[r.outcome]}`}>{r.outcome.replaceAll('-', ' ')}</span>
                  </td>
                  <td className="p-1">{pair(r.main)}</td>
                  <td className="p-1">
                    {r.counts.present} ({r.counts.familiesPresent})
                  </td>
                  <td className="p-1">
                    {r.counts.absent} ({r.counts.familiesAbsent})
                  </td>
                  <td className="p-1">{pair(r.cryingOnly)}</td>
                  <td className="p-1">{pair(r.adultInView)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={panelClass}>
        <h2 className="mb-2 font-semibold">Did the models find the baby?</h2>
        <p className="text-sm">
          Over {found.segments} baby-alone segments: face in {percent(found.face, found.segments)} of frames · hands in{' '}
          {percent(found.hands, found.segments)} · body (shoulders and hips visible) in {percent(found.pose, found.segments)}
        </p>
        <p className="mt-1 text-sm text-slate-400">
          The body model sometimes reports a body that is not there (for example on a close-up of a hand), so the body figure can
          run high.
        </p>
        <p className="mt-1 text-sm text-slate-400">
          Time per frame on this computer: face {mean(run.map((r) => r.msPerFrame.face)).toFixed(0)} ms, hands{' '}
          {mean(run.map((r) => r.msPerFrame.hands)).toFixed(0)} ms, body {mean(run.map((r) => r.msPerFrame.pose)).toFixed(0)} ms
        </p>
      </section>

      <section className={panelClass}>
        <h2 className="mb-2 font-semibold">Agreement between the two labellers</h2>
        <p className="mb-2 text-sm text-slate-400">Reported only; it does not change any outcome. Below 75%, the bar for the model means little.</p>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {agree.map((a) => (
            <li key={a.sign}>
              {SIGN_TEXT.get(a.sign) ?? a.sign}: {percent(a.agree, a.n)} <span className="text-slate-500">({a.n} segments)</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
