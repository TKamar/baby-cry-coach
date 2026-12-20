import { NavLink, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Home from './pages/Home'
import Identify from './pages/Identify'
import Log from './pages/Log'
import Learn from './pages/Learn'
import Settings from './pages/Settings'
import Onboarding from './pages/Onboarding'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db/db'

const NAV = [
  { to: '/', key: 'home' },
  { to: '/identify', key: 'identify' },
  { to: '/log', key: 'log' },
  { to: '/learn', key: 'learn' },
  { to: '/settings', key: 'settings' },
] as const

export default function App() {
  const { t } = useTranslation()
  // undefined while loading, null when onboarding has not been completed.
  const onboarded = useLiveQuery(async () => (await db.meta.get('onboardedAt')) ?? null, [])

  if (onboarded === undefined) return null
  if (onboarded === null) {
    return (
      <main className="mx-auto min-h-dvh max-w-md px-4 pt-6 pb-10">
        <Onboarding />
      </main>
    )
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <main className="flex-1 px-4 pt-6 pb-24">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/identify" element={<Identify />} />
          <Route path="/log" element={<Log />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-slate-700 bg-slate-900/95 backdrop-blur">
        <ul className="mx-auto flex max-w-md justify-around">
          {NAV.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `block px-3 py-4 text-sm ${isActive ? 'font-semibold text-amber-300' : 'text-slate-300'}`
                }
              >
                {t(`nav.${item.key}`)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
