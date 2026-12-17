import { CircleUserRound, ClipboardList, Footprints, Play, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import SessionCard, { sessionStats } from '../components/SessionCard'
import { fetchActiveSession, fetchFinishedSessions, startSession } from '../lib/api'
import { fmtKm } from '../lib/format'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'

function startOfWeek(d = new Date()) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)) // hétfő
  return x
}

export default function Feed() {
  const { me, members, exercises, exerciseById } = useApp()
  const nav = useNavigate()
  const [sessions, setSessions] = useState<SessionFull[] | null>(null)
  const [active, setActive] = useState<{ id: string; name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    fetchFinishedSessions({ limit: 40 }).then(setSessions).catch((e) => setErr(e.message))
    fetchActiveSession(me!.id).then(setActive).catch(() => {})
  }, [me])

  async function start(kind: 'empty' | 'run') {
    setBusy(true)
    try {
      const run = exercises.find((e) => e.name === 'Futás')
      const id = await startSession(me!.id, kind === 'run' && run ? { exercise: run } : {})
      nav(`/workout/${id}`)
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }

  const weekStart = startOfWeek().getTime()
  const week = members.map((m) => {
    const mine = (sessions ?? []).filter((s) => s.member_id === m.id && Date.parse(s.started_at) >= weekStart)
    const stats = mine.map((s) => sessionStats(s, exerciseById))
    return {
      m,
      count: mine.length,
      vol: stats.reduce((a, b) => a + b.vol, 0),
      km: stats.reduce((a, b) => a + b.distance, 0),
    }
  })

  return (
    <>
      <Header
        title={`Szia, ${me!.name}!`}
        right={<Link to="/profile" className="icon-btn text-zinc-300" aria-label="Profil"><CircleUserRound size={24} strokeWidth={1.5} /></Link>}
      />
      <div className="space-y-5 p-3">
        {active ? (
          <Link to={`/workout/${active.id}`} className="btn w-full"><Play size={18} strokeWidth={2} /> Folyamatban: {active.name}</Link>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <button className="btn col-span-3" disabled={busy} onClick={() => start('empty')}><Plus size={20} strokeWidth={2.25} /> Új edzés</button>
            <Link to="/templates" className="btn-secondary col-span-2"><ClipboardList size={18} strokeWidth={1.75} /> Sablonból</Link>
            <button className="btn-secondary" disabled={busy} onClick={() => start('run')}><Footprints size={18} strokeWidth={1.75} /> Futás</button>
          </div>
        )}

        <section>
          <h2 className="label mb-2">Ezen a héten</h2>
          <div className="grid grid-cols-2 gap-2">
            {week.map(({ m, count, vol, km }) => (
              <div key={m.id} className="card p-3" style={{ borderLeft: `4px solid ${m.color}` }}>
                <div className="font-semibold">{m.name}</div>
                <div className="text-2xl font-bold">{count} <span className="text-sm font-normal text-zinc-400">edzés</span></div>
                <div className="text-xs text-zinc-400">
                  {Math.round(vol).toLocaleString('hu-HU')} kg{km > 0 && ` · ${fmtKm(km)}`}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="label">Legutóbbi edzések</h2>
          {err && <p className="text-red-400">{err}</p>}
          {!sessions && !err && <p className="text-zinc-500">Betöltés…</p>}
          {sessions?.length === 0 && <p className="text-zinc-500">Még nincs rögzített edzés. Kezdd el az elsőt!</p>}
          {sessions?.slice(0, 20).map((s) => <SessionCard key={s.id} s={s} />)}
        </section>
      </div>
    </>
  )
}
