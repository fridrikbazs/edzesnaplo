import { CalendarDays, ChartNoAxesCombined, ClipboardList, Dumbbell, House, Play, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { DialogHost } from './components/Dialogs'
import ErrorBoundary from './components/ErrorBoundary'
import StartSheet from './components/StartSheet'
import { lazyRetry } from './lib/lazy'
import { repairPush } from './lib/push'
import { findActive } from './lib/start'
import { AppProvider, useApp } from './lib/store'
import { checkGroupCode, getGroupCode, isConfigured, setGroupCode } from './lib/supabase'
import Feed from './pages/Feed'
import Workout from './pages/Workout'
import SessionDetail from './pages/SessionDetail'
import History from './pages/History'
import Plans from './pages/Plans'
import PlanWizard from './pages/PlanWizard'
import TemplateEdit from './pages/TemplateEdit'
import ExerciseDetail from './pages/ExerciseDetail'
const Stats = lazyRetry(() => import('./pages/Stats'))
const Wrapped = lazyRetry(() => import('./pages/Wrapped'))
import Profile from './pages/Profile'
import { BeerPage } from './components/Beer'
import { ImportRunPage } from './components/Running'

export default function App() {
  const [code, setCode] = useState(getGroupCode())
  const onLogout = useCallback(() => setCode(null), [])

  if (!isConfigured) return <NotConfigured />
  if (!code) return <CodeScreen onOk={(c) => { setGroupCode(c); setCode(c) }} />
  return (
    <AppProvider key={code} onLogout={onLogout}>
      <Gate />
    </AppProvider>
  )
}

function NotConfigured() {
  return (
    <div className="mx-auto max-w-md p-6 space-y-3">
      <h1 className="text-2xl font-bold">SportSörKör</h1>
      <p className="text-zinc-400">
        Hiányzik a Supabase beállítás. Add meg a <code>VITE_SUPABASE_URL</code> és <code>VITE_SUPABASE_ANON_KEY</code> értékét (lásd README).
      </p>
    </div>
  )
}

function CodeScreen({ onOk }: { onOk: (code: string) => void }) {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  return (
    <form
      className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setErr(null)
        try {
          if (await checkGroupCode(value.trim())) onOk(value.trim())
          else setErr('Hibás kód.')
        } catch (e) {
          setErr((e as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 text-accent"><Dumbbell size={24} strokeWidth={1.75} /></span><h1 className="text-3xl font-bold">SportSörKör</h1></div>
      <p className="text-zinc-400">Add meg a csapat közös kódját.</p>
      <input autoFocus type="password" placeholder="Csoportkód" value={value} onChange={(e) => setValue(e.target.value)} />
      {err && <p className="text-red-400">{err}</p>}
      <button className="btn" disabled={busy || !value.trim()}>Belépés</button>
    </form>
  )
}

function PickMember() {
  const { members, setMe, logout } = useApp()
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">Ki vagy?</h1>
      <div className="grid grid-cols-2 gap-3">
        {members.map((m) => (
          <button key={m.id} className="card text-lg font-semibold active:bg-white/5" style={{ borderColor: m.color }} onClick={() => setMe(m.id)}>
            {m.name}
          </button>
        ))}
      </div>
      <button className="btn-ghost" onClick={logout}>Másik csoportkód</button>
    </div>
  )
}

function Gate() {
  const { me } = useApp()
  // a Statisztika kódját induláskor a háttérben előre letöltjük, hogy megnyitáskor már kész legyen
  useEffect(() => {
    if (!me) return
    const t = setTimeout(() => Stats.preload(), 2500)
    // az értesítési feliratkozás ellenőrzése / javítása ezen az eszközön (csendben)
    const p = setTimeout(() => { repairPush(me.id).catch(() => {}) }, 4000)
    return () => { clearTimeout(t); clearTimeout(p) }
  }, [me])
  if (!me) return <><PickMember /><DialogHost /></>
  return (
    <HashRouter>
      <div className="mx-auto min-h-dvh max-w-xl pb-24">
        <RouteErrors>
        <Routes>
          <Route path="/" element={<Feed />} />
          <Route path="/workout/:id" element={<Workout />} />
          <Route path="/session/:id" element={<SessionDetail />} />
          <Route path="/history" element={<History />} />
          <Route path="/plan" element={<Plans />} />
          <Route path="/plan/new" element={<PlanWizard />} />
          <Route path="/templates" element={<Navigate to="/plan?tab=templates" replace />} />
          <Route path="/templates/:id" element={<TemplateEdit />} />
          <Route path="/exercises" element={<Navigate to="/plan?tab=exercises" replace />} />
          <Route path="/exercises/:id" element={<ExerciseDetail />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/beer" element={<BeerPage />} />
          <Route path="/wrapped/:year?" element={<Wrapped />} />
          <Route path="/import-run" element={<ImportRunPage />} />
        </Routes>
        </RouteErrors>
      </div>
      <BottomNav />
      <DialogHost />
    </HashRouter>
  )
}

function RouteErrors({ children }: { children: React.ReactNode }) {
  const loc = useLocation()
  return <ErrorBoundary resetKey={loc.pathname}>{children}</ErrorBoundary>
}

function BottomNav() {
  const { me } = useApp()
  const loc = useLocation()
  const nav = useNavigate()
  const [sheet, setSheet] = useState(false)
  const [active, setActive] = useState<{ id: string; name: string } | null>(null)

  useEffect(() => {
    let alive = true
    findActive(me!.id).then((a) => alive && setActive(a))
    return () => { alive = false }
  }, [me, loc.pathname])

  // edzés közben nincs alsó menü, ott a teljes képernyő a naplózásé
  if (loc.pathname.startsWith('/workout/')) return null

  const items = [
    { to: '/', label: 'Főoldal', icon: House },
    { to: '/history', label: 'Előzmények', icon: CalendarDays },
    null,
    { to: '/stats', label: 'Statisztika', icon: ChartNoAxesCombined },
    { to: '/plan', label: 'Tervek', icon: ClipboardList },
  ]
  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-black/85 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="mx-auto grid max-w-xl grid-cols-5 items-end">
          {items.map((i) =>
            i ? (
              <NavLink key={i.to} to={i.to} end={i.to === '/'} className={({ isActive }) => `flex flex-col items-center py-2 text-[11px] ${isActive || (i.to === '/plan' && /^\/(templates|exercises)/.test(loc.pathname)) ? 'text-emerald-400' : 'text-zinc-400'}`}>
                <i.icon size={22} strokeWidth={1.75} className="mb-0.5" />
                {i.label}
              </NavLink>
            ) : (
              <div key="start" className="flex justify-center">
                <button
                  className="relative -mt-5 mb-1 flex h-14 w-14 flex-col items-center justify-center rounded-full bg-accent text-black shadow-lg shadow-emerald-500/20 ring-4 ring-black transition active:scale-95"
                  onClick={() => (active ? nav(`/workout/${active.id}`) : setSheet(true))}
                  aria-label={active ? `Folyamatban lévő edzés: ${active.name}` : 'Edzés indítása'}
                >
                  {active ? <Play size={24} strokeWidth={2.25} /> : <Plus size={28} strokeWidth={2.25} />}
                  {active && <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 animate-pulse rounded-full border-2 border-black bg-amber-400" />}
                </button>
              </div>
            ),
          )}
        </div>
      </nav>
      {sheet && <StartSheet onClose={() => setSheet(false)} />}
    </>
  )
}
