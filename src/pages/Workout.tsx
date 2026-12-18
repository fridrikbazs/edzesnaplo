import { ArrowLeftRight, Check, EllipsisVertical, History as HistoryIcon, Timer, Trash2, Trophy, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import ExercisePicker from '../components/ExercisePicker'
import Header from '../components/Header'
import RestTimer, { startRest, stopRest } from '../components/RestTimer'
import SubstituteSheet from '../components/SubstituteSheet'
import { describeSet, fmtDuration, parseDuration, parseNum } from '../lib/format'
import { RATING_LABEL, recommend } from '../lib/progression'
import { fetchHistory, recordsBroken, withSession, type History } from '../lib/records'
import { useApp } from '../lib/store'
import type { Exercise, Rating, WorkoutSet } from '../lib/types'
import {
  addExercise, addSet, applyValues, discardLocal, pendingAutoSets, rateExercise, fillFromPrevious, finishLocal, loadDraft, removeExercise, removeSet,
  swapExercise, updateSet, useDraft, type DraftExercise, type DraftSet,
  propagateValues,
} from '../lib/workout'

export default function Workout() {
  const { id } = useParams()
  const { me, exerciseById } = useApp()
  const nav = useNavigate()
  const s = useDraft(id!)
  const [status, setStatus] = useState<'loading' | 'ok' | 'missing' | 'finished'>('loading')
  const [hist, setHist] = useState<History | null>(null)
  const [picking, setPicking] = useState<null | { replace?: string }>(null)
  const [swapping, setSwapping] = useState<DraftExercise | null>(null)
  const [menu, setMenu] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const now = useNow()

  useEffect(() => {
    loadDraft(id!)
      .then((d) => setStatus(!d ? 'missing' : d.finished_at ? 'finished' : 'ok'))
      .catch((e) => { setErr(`Nem sikerült betölteni (nincs net?): ${e.message}`); setStatus('missing') })
    fetchHistory(me!.id).then(setHist).catch(() => setHist({ prev: {}, bests: {} }))
  }, [id, me])

  // ajánlott súly / ismétlés beírása az új gyakorlatokba (egyszer gyakorlatonként)
  useEffect(() => {
    if (!s || !hist || s.finished_at) return
    for (const se of s.session_exercises) {
      if (se.recApplied || se.sets.some((x) => x.done)) continue
      const ex = exerciseById(se.exercise_id)
      if (!ex) continue
      const rec = recommend(ex, hist.prev[ex.id] ?? [], hist.rating?.[ex.id], se.sets.length > 1 ? se.sets.length : undefined)
      if (rec) applyValues(s.id, se.id, rec.sets, true)
      else if (se.target && (se.target.reps != null || se.target.kg != null))
        applyValues(s.id, se.id, se.sets.map(() => ({ reps: se.target!.reps, weight_kg: se.target!.kg, distance_m: null, duration_s: null, is_warmup: false })))
      else applyValues(s.id, se.id, [])
    }
  }, [s, hist, exerciseById])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(t)
  }, [toast])

  if (err) return <p className="p-6 text-red-400">{err}</p>
  if (status === 'loading') return <p className="p-6 text-zinc-500">Betöltés…</p>
  if (status === 'finished' || (s && (s.finished_at || s.member_id !== me!.id))) return <Navigate to={`/session/${id}`} replace />
  if (!s) return <p className="p-6 text-zinc-500">Ez az edzés nem létezik.</p>

  async function finish() {
    ;(document.activeElement as HTMLElement | null)?.blur()
    await new Promise((r) => setTimeout(r, 50)) // a blur-mentés lefusson
    const auto = pendingAutoSets(s!.id)
    const includeAuto = auto > 0 && confirm(`${auto} sorozat ki van töltve (ajánlás / legutóbbi érték), de nincs kipipálva. Ezeket is elvégezted?\n\nOK: mentjük őket is · Mégse: kimaradnak`)
    if (finishLocal(s!.id, includeAuto)) {
      stopRest()
      nav(`/session/${s!.id}`, { replace: true })
      return
    }
    if (confirm('Egy sorozatba sincs beírva érték. Elveted az edzést?')) discard(true)
  }

  function discard(skipConfirm = false) {
    if (!skipConfirm && !confirm('Biztosan elveted ezt az edzést? Minden rögzített sorozat törlődik.')) return
    stopRest()
    discardLocal(s!.id)
    nav('/', { replace: true })
  }

  function pick(ex: Exercise) {
    if (picking?.replace) swapExercise(s!.id, picking.replace, ex.id)
    else addExercise(s!.id, ex.id)
    setPicking(null)
  }

  const elapsed = (now - Date.parse(s.started_at)) / 1000

  return (
    <>
      <Header
        back
        title={<span>{s.name} <span className="ml-2 inline-flex items-center gap-1 align-middle text-sm font-normal text-zinc-400 tabular"><Timer size={14} />{fmtDuration(elapsed)}</span></span>}
        right={
          <div className="relative flex items-center gap-1">
            <button className="btn px-3 py-2" onClick={finish}>Kész</button>
            <button className="icon-btn text-zinc-300" onClick={() => setMenu(!menu)} aria-label="Továbbiak"><EllipsisVertical size={20} /></button>
            {menu && (
              <div className="absolute right-0 top-11 z-20 w-56 rounded-xl border border-line-2 bg-panel-2 p-1 shadow-xl" onClick={() => setMenu(false)}>
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-red-400 active:bg-red-500/10" onClick={() => discard()}><Trash2 size={16} /> Edzés elvetése</button>
              </div>
            )}
          </div>
        }
      />
      <div className="space-y-3 p-3 pb-32">
        {s.session_exercises.map((se) => {
          const ex = exerciseById(se.exercise_id)
          if (!ex) return null
          return (
            <ExerciseBlock
              key={se.id}
              sessionId={s.id}
              se={se}
              ex={ex}
              prev={hist?.prev[se.exercise_id] ?? []}
              lastRating={hist?.rating?.[se.exercise_id] ?? null}
              best={hist?.bests[se.exercise_id]}
              onSwap={() => setSwapping(se)}
              onError={setErr}
              onRecord={setToast}
            />
          )
        })}
        <button className="btn-secondary w-full" onClick={() => setPicking({})}>+ Gyakorlat hozzáadása</button>
        <button className="btn w-full" onClick={finish}><Check size={18} strokeWidth={2.5} /> Edzés befejezése</button>
      </div>
      {toast && (
        <div className="fixed inset-x-0 top-16 z-30 mx-auto max-w-xl px-3" role="status">
          <div className="card flex items-center gap-3 border-amber-400/50 bg-zinc-950/95 py-3 shadow-2xl">
            <Trophy size={22} className="shrink-0 text-amber-400" />
            <div className="text-sm"><div className="font-semibold text-amber-300">Új rekord!</div>{toast}</div>
          </div>
        </div>
      )}
      <RestTimer />
      {swapping && exerciseById(swapping.exercise_id) && (
        <SubstituteSheet
          ex={exerciseById(swapping.exercise_id)!}
          prev={hist?.prev}
          onPick={(e) => { swapExercise(s.id, swapping.id, e.id); setSwapping(null) }}
          onSearch={() => { setPicking({ replace: swapping.id }); setSwapping(null) }}
          onClose={() => setSwapping(null)}
        />
      )}
      {picking && <ExercisePicker onPick={pick} onClose={() => setPicking(null)} />}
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

function ExerciseBlock({ sessionId, se, ex, prev, lastRating, best, onSwap, onError, onRecord }: {
  sessionId: string
  se: DraftExercise
  ex: Exercise
  prev: WorkoutSet[]
  lastRating: Rating | null
  best: History['bests'][string] | undefined
  onSwap: () => void
  onError: (msg: string) => void
  onRecord: (msg: string) => void
}) {
  function remove() {
    if (!confirm(`Törlöd: ${ex.name}?`)) return
    removeExercise(sessionId, se.id)
  }
  const canFill = prev.length > 0 && se.sets.some((x) => !x.done)
  const target = se.target
  const rec = recommend(ex, prev, lastRating)
  const recText = rec && rec.note !== 'Mint legutóbb' && rec.sets.find((x) => !x.is_warmup)

  function rate(r: Rating) {
    const next = se.rating === r ? null : r
    rateExercise(sessionId, se.id, next)
    if (!next) return
    // azonnal újraszámoljuk a hátralévő sorozatokat: a mai kész sorozatokból, ha nincs ilyen,
    // a most beírt értékekből, és csak végső esetben a legutóbbi edzésből
    const doneToday = se.sets.filter((x) => x.done)
    const typed = se.sets.filter((x) => !x.done && !x.auto && !x.is_warmup && (x.reps != null || x.duration_s != null)).map((x) => ({ ...x, done: true }))
    const base = doneToday.some((x) => !x.is_warmup) ? doneToday : typed.length ? typed : prev
    const fresh = recommend(ex, base, next, se.sets.length)
    if (fresh) applyValues(sessionId, se.id, fresh.sets)
  }
  return (
    <section className="card space-y-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-semibold">{ex.name}</h2>
          {ex.name_en && <p className="text-xs italic text-zinc-500">{ex.name_en}</p>}
          {prev.length > 0 && (
            <p className="text-xs text-zinc-500">Legutóbb: {prev.map((p) => describeSet(ex, p)).join(', ')}</p>
          )}
          {recText && (
            <p className="text-xs text-emerald-400/90">Ajánlott: {describeSet(ex, { ...recText, done: true } as WorkoutSet)} · {rec.note}</p>
          )}
          {!prev.length && target && (target.reps || target.kg) && (
            <p className="text-xs text-zinc-500">Cél: {[target.kg && `${target.kg} kg`, target.reps && `${target.reps} ism.`].filter(Boolean).join(' × ')}</p>
          )}
        </div>
        <div className="flex shrink-0">
          <button className="icon-btn" onClick={remove} aria-label="Gyakorlat törlése"><X size={18} /></button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="chip flex items-center gap-1.5 text-xs" onClick={onSwap} aria-label="Gyakorlat cseréje">
          <ArrowLeftRight size={13} /> Helyettesítés
        </button>
        {canFill && (
          <button className="chip flex items-center gap-1.5 text-xs" onClick={() => fillFromPrevious(sessionId, se.id, prev)}>
            <HistoryIcon size={13} /> Mint legutóbb
          </button>
        )}
      </div>
      <div className="space-y-1.5">
        {se.sets.map((set, i) => (
          <SetRow
            key={set.id}
            sessionId={sessionId}
            ex={ex}
            set={set}
            index={i}
            hint={prev[i] ?? prev.at(-1) ?? (i > 0 ? se.sets[i - 1] : undefined) ?? (target ? { reps: target.reps, weight_kg: target.kg } : undefined)}
            records={set.done ? recordsBroken(ex, set, best) : []}
            onDone={(done) => {
              const broken = recordsBroken(ex, done, withSession(best, se.sets.filter((x) => x.id !== set.id && x.done)))
              if (broken.length) onRecord(`${ex.name}: ${describeSet(ex, done)} – ${broken.join(', ')}`)
            }}
            onError={onError}
          />
        ))}
      </div>
      <button className="btn-ghost w-full text-emerald-400" onClick={() => addSet(sessionId, se.id)}>+ Sorozat</button>
      {ex.tracking_type !== 'distance_time' && (
        <div className="flex items-center gap-2 border-t border-line pt-2">
          <span className="text-xs text-zinc-500">Milyen most?</span>
          {(['easy', 'ok', 'hard'] as Rating[]).map((r) => (
            <button key={r} className={`${se.rating === r ? 'chip-on' : 'chip'} flex-1 px-1 text-xs`} onClick={() => rate(r)} aria-pressed={se.rating === r}>
              {RATING_LABEL[r]}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

const num = (v: number | null | undefined) => (v == null ? '' : String(Number(v)))

function SetRow({ sessionId, ex, set, index, hint, records, onDone, onError }: {
  sessionId: string
  ex: Exercise
  set: DraftSet
  index: number
  hint?: Partial<WorkoutSet>
  records: string[]
  onDone: (s: WorkoutSet) => void
  onError: (msg: string) => void
}) {
  const t = ex.tracking_type
  const [reps, setReps] = useState(num(set.reps))
  const [kg, setKg] = useState(num(set.weight_kg))
  const [km, setKm] = useState(set.distance_m == null ? '' : String(Number(set.distance_m) / 1000))
  const [time, setTime] = useState(set.duration_s == null ? '' : fmtDuration(set.duration_s))

  // külső változás (pl. „Mint legutóbb”) után frissítjük a mezőket
  useEffect(() => setReps(num(set.reps)), [set.reps])
  useEffect(() => setKg(num(set.weight_kg)), [set.weight_kg])
  useEffect(() => setKm(set.distance_m == null ? '' : String(Number(set.distance_m) / 1000)), [set.distance_m])
  useEffect(() => setTime(set.duration_s == null ? '' : fmtDuration(set.duration_s)), [set.duration_s])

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

  function toggleDone() {
    if (set.done) return updateSet(sessionId, set.id, { done: false })
    const p = values(true)
    const ok = t === 'weight_reps' || t === 'reps' ? p.reps != null : t === 'time' ? p.duration_s != null : p.distance_m != null || p.duration_s != null
    if (!ok) return onError('Add meg az értékeket a sorozathoz.')
    updateSet(sessionId, set.id, { ...p, done: true })
    propagateValues(sessionId, set.id)
    if (ex.category !== 'cardio') startRest(ex.id)
    navigator.vibrate?.(15)
    onDone({ ...set, ...p, done: true })
  }

  function blur() {
    const p = values(false)
    const changed = (Object.keys(p) as (keyof WorkoutSet)[]).some((k) => (p[k] ?? null) !== (set[k] == null ? null : Number(set[k])))
    if (changed) {
      updateSet(sessionId, set.id, p)
      propagateValues(sessionId, set.id)
    }
  }

  const field = (value: string, setter: (v: string) => void, placeholder: string, label: string, mode: 'decimal' | 'numeric' | 'text' = 'decimal') => (
    <label className="flex min-w-0 flex-1 items-center gap-1">
      <input
        className={`w-full min-w-0 px-2 py-2 text-center placeholder:text-zinc-600 ${set.auto ? 'text-zinc-400' : ''}`}
        inputMode={mode}
        value={value}
        placeholder={placeholder}
        onChange={(e) => setter(e.target.value)}
        onBlur={blur}
      />
      <span className="shrink-0 text-xs text-zinc-500">{label}</span>
    </label>
  )

  return (
    <div className={`flex items-center gap-2 rounded-xl px-1 ${set.done ? 'bg-emerald-500/10' : ''}`}>
      <button
        className={`relative w-7 shrink-0 text-center text-sm font-semibold ${set.is_warmup ? 'text-amber-400' : 'text-zinc-400'}`}
        title="Bemelegítő sorozat be/ki"
        onClick={() => updateSet(sessionId, set.id, { is_warmup: !set.is_warmup })}
      >
        {records.length > 0 ? <Trophy size={16} className="mx-auto text-amber-400" aria-label={`Rekord: ${records.join(', ')}`} /> : set.is_warmup ? 'B' : index + 1}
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
      <button className="flex w-6 shrink-0 justify-center text-zinc-600" onClick={() => removeSet(sessionId, set.id)} aria-label="Sorozat törlése"><X size={16} /></button>
    </div>
  )
}
