import { useState } from 'react'
import type { Labeller } from './model'
import { Label } from './screens/Label'
import { Report } from './screens/Report'
import { Run } from './screens/Run'
import { SpeedCheck } from './screens/SpeedCheck'
import { Videos } from './screens/Videos'
import { panelClass, type OpenFiles } from './screens/shared'
import { InsecureContextError } from './hash'

type Tab = 'videos' | 'label' | 'run' | 'report' | 'speed'

const TABS: Record<Labeller, { id: Tab; text: string }[]> = {
  A: [
    { id: 'videos', text: 'Videos' },
    { id: 'label', text: 'Label' },
    { id: 'run', text: 'Run' },
    { id: 'report', text: 'Report' },
    { id: 'speed', text: 'Speed check' },
  ],
  B: [{ id: 'label', text: 'Label' }],
}

/**
 * The Stage 0 lab: never part of the app build. Video files stay in this tab's memory only;
 * the database holds labels and numbers.
 */
export function App() {
  const secure = window.isSecureContext
  const [who, setWho] = useState<Labeller>('A')
  const [tab, setTab] = useState<Tab>(secure ? 'videos' : 'speed')
  const [files, setFiles] = useState<OpenFiles>(() => new Map())
  const tabs = TABS[who]
  const current = tabs.some((t) => t.id === tab) ? tab : tabs[0].id

  const openFile = (id: string, file: File) => setFiles((previous) => new Map(previous).set(id, file))
  const shown = (id: Tab) => current === id

  /** Switching screens only hides the others: a run keeps going while you label. Players pause. */
  function show(change: () => void) {
    document.querySelectorAll('main video').forEach((v) => (v as HTMLVideoElement).pause())
    change()
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Stage 0 lab</h1>
        <fieldset className="flex items-center gap-3 text-sm">
          <legend className="sr-only">Who is labelling</legend>
          {(['A', 'B'] as const).map((l) => (
            <label key={l} className="flex items-center gap-1">
              <input type="radio" name="labeller" checked={who === l} onChange={() => show(() => setWho(l))} />
              {l === 'A' ? 'Labeller A (owner)' : 'Labeller B'}
            </label>
          ))}
        </fieldset>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Screens">
        {tabs.map((t) => (
          <button
            key={t.id}
            aria-current={t.id === current ? 'page' : undefined}
            className={`rounded px-3 py-1.5 text-sm ${t.id === current ? 'bg-sky-700 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}
            onClick={() => show(() => setTab(t.id))}
          >
            {t.text}
          </button>
        ))}
      </nav>
      <main>
        <div hidden={!shown('speed')}>
          <SpeedCheck />
        </div>
        {!secure && !shown('speed') && <p className={`${panelClass} text-amber-300`}>{new InsecureContextError().message}</p>}
        {secure && (
          <>
            <div hidden={!shown('videos')}>
              <Videos files={files} openFile={openFile} />
            </div>
            <div hidden={!shown('label')}>
              <Label key={who} who={who} files={files} />
            </div>
            <div hidden={!shown('run')}>
              <Run files={files} />
            </div>
            <div hidden={!shown('report')}>
              <Report />
            </div>
          </>
        )}
      </main>
    </div>
  )
}
