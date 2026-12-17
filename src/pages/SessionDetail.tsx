import { Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Header from '../components/Header'
import { sessionStats } from '../components/SessionCard'
import { deleteSession, fetchSessionFull } from '../lib/api'
import { describeSet, e1rm, fmtDateTime, fmtDuration, fmtKg, fmtKm, pace } from '../lib/format'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'

export default function SessionDetail() {
  const { id } = useParams()
  const { me, memberById, exerciseById } = useApp()
  const nav = useNavigate()
  const [s, setS] = useState<SessionFull | null | undefined>(undefined)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    fetchSessionFull(id!).then(setS).catch((e) => setErr(e.message))
  }, [id])

  if (err) return <p className="p-6 text-red-400">{err}</p>
  if (s === undefined) return <p className="p-6 text-zinc-500">Betöltés…</p>
  if (s === null) return <p className="p-6 text-zinc-500">Ez az edzés nem létezik.</p>

  const m = memberById(s.member_id)
  const st = sessionStats(s, exerciseById)
  const mine = s.member_id === me!.id

  async function remove() {
    if (!confirm('Biztosan törlöd ezt az edzést? Nem visszavonható.')) return
    try {
      await deleteSession(s!.id)
      nav('/', { replace: true })
    } catch (e) { setErr((e as Error).message) }
  }

  return (
    <>
      <Header back title={s.name} />
      <div className="space-y-3 p-3">
        <div className="card">
          <div className="flex items-center gap-2 text-sm text-zinc-400">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: m?.color }} />
            <span className="font-medium text-zinc-200">{m?.name}</span> · {fmtDateTime(s.started_at)}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Stat label="Időtartam" value={fmtDuration(st.dur)} />
            {st.vol === 0 && st.distance > 0 && st.dur != null
              ? <Stat label="Átlagtempó" value={avgPace(s, exerciseById)} />
              : <Stat label="Volumen" value={`${Math.round(st.vol).toLocaleString('hu-HU')} kg`} />}
            <Stat label={st.distance > 0 ? 'Táv' : 'Sorozat'} value={st.distance > 0 ? fmtKm(st.distance) : String(st.setCount)} />
          </div>
          {!s.finished_at && mine && <Link to={`/workout/${s.id}`} className="btn mt-3 w-full"><Play size={18} strokeWidth={2} /> Folytatás</Link>}
        </div>

        {s.session_exercises.map((se) => {
          const ex = exerciseById(se.exercise_id)
          if (!ex) return null
          const best = Math.max(0, ...se.sets.filter((x) => x.done && !x.is_warmup).map((x) => e1rm(x.weight_kg, x.reps) ?? 0))
          return (
            <section key={se.id} className="card">
              <div className="flex items-baseline justify-between gap-2">
                <Link to={`/exercises/${ex.id}`} className="font-semibold underline-offset-4 hover:underline">{ex.name}</Link>
                {best > 0 && <span className="text-xs text-zinc-400">becsült 1RM {fmtKg(Math.round(best * 10) / 10)}</span>}
              </div>
              <ol className="mt-2 space-y-1 text-sm">
                {se.sets.map((x, i) => (
                  <li key={x.id} className="flex gap-3">
                    <span className={`w-6 ${x.is_warmup ? 'text-amber-400' : 'text-zinc-500'}`}>{x.is_warmup ? 'B' : i + 1}</span>
                    <span>{describeSet(ex, x)}</span>
                  </li>
                ))}
              </ol>
            </section>
          )
        })}

        {mine && <button className="btn-danger w-full" onClick={remove}>Edzés törlése</button>}
      </div>
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-lg font-bold">{value}</div>
      <div className="text-xs text-zinc-500">{label}</div>
    </div>
  )
}

function avgPace(s: SessionFull, exerciseById: ReturnType<typeof useApp>['exerciseById']) {
  const sets = s.session_exercises
    .filter((se) => exerciseById(se.exercise_id)?.tracking_type === 'distance_time')
    .flatMap((se) => se.sets.filter((x) => x.done && x.distance_m && x.duration_s))
  const d = sets.reduce((a, x) => a + Number(x.distance_m), 0)
  const t = sets.reduce((a, x) => a + Number(x.duration_s), 0)
  return pace(d || null, t || null)
}
