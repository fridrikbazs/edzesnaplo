import { Check, Timer, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import ExercisePicker from '../components/ExercisePicker'
import Header from '../components/Header'
import {
  addExerciseToSession, addSet, deleteSession, deleteSessionExercise, deleteSet,
  fetchFinishedSessions, fetchSessionFull, finishSession, updateSet,
} from '../lib/api'
import { describeSet, fmtDuration, parseDuration, parseNum } from '../lib/format'
import { useApp } from '../lib/store'
import type { Exercise, SessionFull, WorkoutSet } from '../lib/types'

type SE = SessionFull['session_exercises'][number]

export default function Workout() {
  const { id } = useParams()
  const { me, exerciseById } = useApp()
  const nav = useNavigate()
  const [s, setS] = useState<SessionFull | null | undefined>(undefined)
  const [prev, setPrev] = useState<Map<string, WorkoutSet[]>>(new Map())
  const [picking, setPicking] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const now = useNow()

  useEffect(() => {
    fetchSessionFull(id!).then(setS).catch((e) => setErr(e.message))
    fetchFinishedSessions({ memberId: me!.id, limit: 30 })
      .then((list) => {
        const map = new Map<string, WorkoutSet[]>()
        for (const sess of list)
          for (const se of sess.session_exercises)
            if (!map.has(se.exercise_id)) map.set(se.exercise_id, se.sets.filter((x) => x.done && !x.is_warmup))
        setPrev(map)
      })
      .catch(() => {})
  }, [id, me])

  if (err) return <p className="p-6 text-red-400">{err}</p>
  if (s === undefined) return <p className="p-6 text-zinc-500">Betöltés…</p>
  if (s === null) return <p className="p-6 text-zinc-500">Ez az edzés nem létezik.</p>
  if (s.finished_at || s.member_id !== me!.id) return <Navigate to={`/session/${s.id}`} replace />

  const patchSE = (seId: string, fn: (se: SE) => SE | null) =>
    setS((cur) => cur && {
      ...cur,
      session_exercises: cur.session_exercises.map((x) => (x.id === seId ? fn(x) : x)).filter(Boolean) as SE[],
    })

  async function run(fn: () => Promise<void>) {
    try { await fn() } catch (e) { setErr((e as Error).message) }
  }

  async function pick(ex: Exercise) {
    setPicking(false)
    await run(async () => {
      await addExerciseToSession(s!.id, ex.id, s!.session_exercises.length)
      setS(await fetchSessionFull(s!.id))
    })
  }

  async function finish() {
    setBusy(true)
    ;(document.activeElement as HTMLElement | null)?.blur()
    await new Promise((r) => setTimeout(r, 50)) // a blur-mentés elinduljon
    await run(async () => {
      if (await finishSession(s!.id)) {
        nav(`/session/${s!.id}`, { replace: true })
        return
      }
      if (confirm('Egy sorozatba sincs beírva érték. Elveted az edzést?')) await discard(true)
    })
    setBusy(false)
  }

  async function discard(skipConfirm = false) {
    if (!skipConfirm && !confirm('Biztosan elveted ezt az edzést? Minden rögzített sorozat törlődik.')) return
    await run(async () => {
      await deleteSession(s!.id)
      nav('/', { replace: true })
    })
  }

  const elapsed = (now - Date.parse(s.started_at)) / 1000

  return (
    <>
      <Header
        back
        title={<span>{s.name} <span className="ml-2 inline-flex items-center gap-1 align-middle text-sm font-normal text-zinc-400 tabular"><Timer size={14} />{fmtDuration(elapsed)}</span></span>}
        right={<button className="btn px-3 py-2" disabled={busy} onClick={finish}>Kész</button>}
      />
      <div className="space-y-3 p-3">
        {s.session_exercises.map((se) => {
          const ex = exerciseById(se.exercise_id)
          if (!ex) return null
          return (
            <ExerciseBlock
              key={se.id}
              se={se}
              ex={ex}
              prev={prev.get(se.exercise_id) ?? []}
              onChange={(fn) => patchSE(se.id, fn)}
              onError={setErr}
            />
          )
        })}
        <button className="btn-secondary w-full" onClick={() => setPicking(true)}>+ Gyakorlat hozzáadása</button>
        <button className="btn w-full" disabled={busy} onClick={finish}><Check size={18} strokeWidth={2.5} /> Edzés befejezése</button>
        <button className="btn-danger w-full" onClick={() => discard()}>Edzés elvetése</button>
      </div>
      {picking && <ExercisePicker onPick={pick} onClose={() => setPicking(false)} />}
    </>
  )
}

function useNow() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

function ExerciseBlock({ se, ex, prev, onChange, onError }: {
  se: SE
  ex: Exercise
  prev: WorkoutSet[]
  onChange: (fn: (se: SE) => SE | null) => void
  onError: (msg: string) => void
}) {
  async function add() {
    try {
      const last = se.sets.at(-1)
      const created = await addSet(se.id, (last?.set_number ?? 0) + 1, last && last.done ? last : undefined)
      onChange((x) => ({ ...x, sets: [...x.sets, { ...created, done: false }] }))
    } catch (e) { onError((e as Error).message) }
  }
  async function remove() {
    if (!confirm(`Törlöd: ${ex.name}?`)) return
    try {
      await deleteSessionExercise(se.id)
      onChange(() => null)
    } catch (e) { onError((e as Error).message) }
  }
  return (
    <section className="card space-y-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{ex.name}</h2>
          {ex.name_en && <p className="text-xs italic text-zinc-500">{ex.name_en}</p>}
          {prev.length > 0 && (
            <p className="text-xs text-zinc-500">Legutóbb: {prev.map((p) => describeSet(ex, p)).join(', ')}</p>
          )}
        </div>
        <button className="icon-btn" onClick={remove} aria-label="Gyakorlat törlése"><X size={18} /></button>
      </div>
      <div className="space-y-1.5">
        {se.sets.map((set, i) => (
          <SetRow
            key={set.id}
            ex={ex}
            set={set}
            index={i}
            hint={prev[i] ?? prev.at(-1) ?? (i > 0 ? se.sets[i - 1] : undefined)}
            onSaved={(patch) => onChange((x) => ({ ...x, sets: x.sets.map((y) => (y.id === set.id ? { ...y, ...patch } : y)) }))}
            onDeleted={() => onChange((x) => ({ ...x, sets: x.sets.filter((y) => y.id !== set.id) }))}
            onError={onError}
          />
        ))}
      </div>
      <button className="btn-ghost w-full text-emerald-400" onClick={add}>+ Sorozat</button>
    </section>
  )
}

const num = (v: number | null | undefined) => (v == null ? '' : String(Number(v)))

function SetRow({ ex, set, index, hint, onSaved, onDeleted, onError }: {
  ex: Exercise
  set: WorkoutSet
  index: number
  hint?: WorkoutSet
  onSaved: (patch: Partial<WorkoutSet>) => void
  onDeleted: () => void
  onError: (msg: string) => void
}) {
  const t = ex.tracking_type
  const [reps, setReps] = useState(num(set.reps))
  const [kg, setKg] = useState(num(set.weight_kg))
  const [km, setKm] = useState(set.distance_m == null ? '' : String(Number(set.distance_m) / 1000))
  const [time, setTime] = useState(set.duration_s == null ? '' : fmtDuration(set.duration_s))

  const hints = useMemo(() => ({
    reps: num(hint?.reps),
    kg: num(hint?.weight_kg),
    km: hint?.distance_m == null ? '' : String(Number(hint.distance_m) / 1000),
    time: hint?.duration_s == null ? '' : fmtDuration(hint.duration_s),
  }), [hint])

  function values(fillFromHint: boolean): Partial<WorkoutSet> {
    const pick = (v: string, h: string) => (v.trim() === '' && fillFromHint ? h : v)
    const p: Partial<WorkoutSet> = {}
    if (t === 'weight_reps' || t === 'reps') {
      p.reps = parseNum(pick(reps, hints.reps))
      p.weight_kg = parseNum(pick(kg, hints.kg))
    }
    if (t === 'distance_time') {
      const k = parseNum(pick(km, hints.km))
      p.distance_m = k == null ? null : Math.round(k * 1000)
    }
    if (t === 'distance_time' || t === 'time') p.duration_s = parseDuration(pick(time, hints.time))
    return p
  }

  async function save(patch: Partial<WorkoutSet>) {
    try {
      await updateSet(set.id, patch)
      onSaved(patch)
    } catch (e) { onError((e as Error).message) }
  }

  async function toggleDone() {
    if (set.done) return save({ done: false })
    const p = values(true)
    // a mezőket is kitöltjük a javasolt értékkel
    if (p.reps !== undefined) setReps(num(p.reps))
    if (p.weight_kg !== undefined) setKg(num(p.weight_kg))
    if (p.distance_m !== undefined) setKm(p.distance_m == null ? '' : String(p.distance_m / 1000))
    if (p.duration_s !== undefined) setTime(p.duration_s == null ? '' : fmtDuration(p.duration_s))
    const ok = t === 'weight_reps' || t === 'reps' ? p.reps != null : t === 'time' ? p.duration_s != null : p.distance_m != null || p.duration_s != null
    if (!ok) return onError('Add meg az értékeket a sorozathoz.')
    await save({ ...p, done: true })
  }

  async function remove() {
    try {
      await deleteSet(set.id)
      onDeleted()
    } catch (e) { onError((e as Error).message) }
  }

  const blur = () => save(values(false))
  const field = (value: string, set: (v: string) => void, placeholder: string, label: string, mode: 'decimal' | 'numeric' | 'text' = 'decimal') => (
    <label className="flex min-w-0 flex-1 items-center gap-1">
      <input
        className={`w-full min-w-0 px-2 py-2 text-center ${placeholder ? 'placeholder:text-zinc-600' : ''}`}
        inputMode={mode}
        value={value}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
        onBlur={blur}
      />
      <span className="shrink-0 text-xs text-zinc-500">{label}</span>
    </label>
  )

  return (
    <div className={`flex items-center gap-2 rounded-xl px-1 ${set.done ? 'bg-emerald-500/10' : ''}`}>
      <button
        className={`w-7 shrink-0 text-center text-sm font-semibold ${set.is_warmup ? 'text-amber-400' : 'text-zinc-400'}`}
        title="Bemelegítő sorozat be/ki"
        onClick={() => save({ is_warmup: !set.is_warmup })}
      >
        {set.is_warmup ? 'B' : index + 1}
      </button>
      {t === 'weight_reps' && <>{field(kg, setKg, hints.kg, 'kg')}{field(reps, setReps, hints.reps, 'ism', 'numeric')}</>}
      {t === 'reps' && <>{field(reps, setReps, hints.reps, 'ism', 'numeric')}{field(kg, setKg, hints.kg, '+kg')}</>}
      {t === 'distance_time' && <>{field(km, setKm, hints.km, 'km')}{field(time, setTime, hints.time || 'pp:mm', 'idő', 'text')}</>}
      {t === 'time' && field(time, setTime, hints.time || 'pp:mm', 'idő', 'text')}
      <button
        className={`h-10 w-10 shrink-0 rounded-lg text-lg ${set.done ? 'bg-emerald-500 text-zinc-950' : 'bg-white/5 text-zinc-400'}`}
        onClick={toggleDone}
        aria-label="Sorozat kész"
      ><Check size={18} strokeWidth={2.5} className="mx-auto" /></button>
      <button className="flex w-6 shrink-0 justify-center text-zinc-600" onClick={remove} aria-label="Sorozat törlése"><X size={16} /></button>
    </div>
  )
}
