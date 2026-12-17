import { CalendarDays, ChartNoAxesCombined, ClipboardList, Dumbbell, House } from 'lucide-react'
import { lazy, Suspense, useCallback, useState } from 'react'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { AppProvider, useApp } from './lib/store'
import { checkGroupCode, getGroupCode, isConfigured, setGroupCode } from './lib/supabase'
import Feed from './pages/Feed'
import Workout from './pages/Workout'
import SessionDetail from './pages/SessionDetail'
import History from './pages/History'
import Templates from './pages/Templates'
import TemplateEdit from './pages/TemplateEdit'
import Exercises from './pages/Exercises'
import ExerciseDetail from './pages/ExerciseDetail'
const Stats = lazy(() => import('./pages/Stats'))
import Profile from './pages/Profile'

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
      <h1 className="text-2xl font-bold">Edzésnapló</h1>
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
      <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 text-accent"><Dumbbell size={24} strokeWidth={1.75} /></span><h1 className="text-3xl font-bold">Edzésnapló</h1></div>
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
  if (!me) return <PickMember />
  return (
    <HashRouter>
      <div className="mx-auto min-h-dvh max-w-xl pb-24">
        <Routes>
          <Route path="/" element={<Feed />} />
          <Route path="/workout/:id" element={<Workout />} />
          <Route path="/session/:id" element={<SessionDetail />} />
          <Route path="/history" element={<History />} />
          <Route path="/templates" element={<Templates />} />
          <Route path="/templates/:id" element={<TemplateEdit />} />
          <Route path="/exercises" element={<Exercises />} />
          <Route path="/exercises/:id" element={<ExerciseDetail />} />
          <Route path="/stats" element={<Suspense fallback={<p className="p-6 text-zinc-500">Betöltés…</p>}><Stats /></Suspense>} />
          <Route path="/profile" element={<Profile />} />
        </Routes>
      </div>
      <BottomNav />
    </HashRouter>
  )
}

function BottomNav() {
  const items = [
    { to: '/', label: 'Főoldal', icon: House },
    { to: '/history', label: 'Előzmények', icon: CalendarDays },
    { to: '/stats', label: 'Statisztika', icon: ChartNoAxesCombined },
    { to: '/templates', label: 'Sablonok', icon: ClipboardList },
    { to: '/exercises', label: 'Gyakorlatok', icon: Dumbbell },
  ]
  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-black/80 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="mx-auto grid max-w-xl grid-cols-5">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.to === '/'} className={({ isActive }) => `flex flex-col items-center py-2 text-[11px] ${isActive ? 'text-emerald-400' : 'text-zinc-400'}`}>
            <i.icon size={22} strokeWidth={1.75} className="mb-0.5" />
            {i.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
