import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Header from '../components/Header'
import { describeSet, e1rm, fmtDate, fmtKg, fmtKm, TRACKING_LABEL, volume } from '../lib/format'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'
import type { WorkoutSet } from '../lib/types'

interface Row {
  id: string
  sets: WorkoutSet[]
  sessions: { id: string; member_id: string; started_at: string; finished_at: string | null }
}

/** Egy gyakorlat története és rekordjai. A grafikonok a 2. körben ide kerülnek. */
export default function ExerciseDetail() {
  const { id } = useParams()
  const { me, members, exerciseById } = useApp()
  const ex = exerciseById(id!)
  const [who, setWho] = useState(me!.id)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    setRows(null)
    db().from('session_exercises')
      .select('id, sets(*), sessions!inner(id, member_id, started_at, finished_at)')
      .eq('exercise_id', id!)
      .eq('sessions.member_id', who)
      .not('sessions.finished_at', 'is', null)
      .then((r) => {
        const data = must(r) as unknown as Row[]
        data.sort((a, b) => Date.parse(b.sessions.started_at) - Date.parse(a.sessions.started_at))
        for (const d of data) d.sets.sort((a, b) => a.set_number - b.set_number)
        setRows(data)
      })
      .then(undefined, (e) => setErr(e.message))
  }, [id, who])

  if (!ex) return <p className="p-6 text-zinc-500">Ismeretlen gyakorlat.</p>

  const work = (rows ?? []).flatMap((r) => r.sets.filter((s) => s.done && !s.is_warmup))
  const strength = ex.tracking_type === 'weight_reps'
  const bestE1rm = Math.max(0, ...work.map((s) => e1rm(s.weight_kg, s.reps) ?? 0))
  const maxKg = Math.max(0, ...work.map((s) => Number(s.weight_kg) || 0))
  const maxReps = Math.max(0, ...work.map((s) => s.reps ?? 0))
  const longest = Math.max(0, ...work.map((s) => Number(s.distance_m) || 0))
  const totalKm = work.reduce((a, s) => a + (Number(s.distance_m) || 0), 0)

  return (
    <>
      <Header back title={ex.name} />
      <div className="space-y-3 p-3">
        {ex.name_en && <p className="italic text-zinc-300">{ex.name_en}</p>}
        <p className="text-sm text-zinc-400">{ex.muscle} · {ex.equipment} · {TRACKING_LABEL[ex.tracking_type]}</p>
        <div className="flex gap-2 overflow-x-auto">
          {members.map((m) => (
            <button key={m.id} className={who === m.id ? 'chip-on' : 'chip'} onClick={() => setWho(m.id)}>{m.name}</button>
          ))}
        </div>
        {err && <p className="text-red-400">{err}</p>}
        {!rows && !err && <p className="text-zinc-500">Betöltés…</p>}
        {rows && (
          <>
            <div className="card grid grid-cols-3 gap-2 text-center">
              {strength && <>
                <Stat label="Max súly" value={fmtKg(maxKg || null)} />
                <Stat label="Becsült 1RM" value={fmtKg(bestE1rm ? Math.round(bestE1rm * 10) / 10 : null)} />
              </>}
              {ex.tracking_type === 'reps' && <Stat label="Max ismétlés" value={String(maxReps || '–')} />}
              {ex.tracking_type === 'distance_time' && <>
                <Stat label="Leghosszabb" value={fmtKm(longest || null)} />
                <Stat label="Összesen" value={fmtKm(totalKm || null)} />
              </>}
              <Stat label="Alkalom" value={String(rows.length)} />
            </div>
            {rows.length === 0 && <p className="text-zinc-500">Még nincs rögzítve.</p>}
            {rows.map((r) => (
              <Link key={r.id} to={`/session/${r.sessions.id}`} className="card block active:bg-zinc-800">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{fmtDate(r.sessions.started_at)}</span>
                  {strength && <span className="text-zinc-400">{Math.round(volume(r.sets)).toLocaleString('hu-HU')} kg volumen</span>}
                </div>
                <p className="mt-1 text-sm text-zinc-300">
                  {r.sets.filter((s) => s.done).map((s) => describeSet(ex, s)).join(' · ')}
                </p>
              </Link>
            ))}
          </>
        )}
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
