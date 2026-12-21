import { AlertTriangle, ArrowLeftRight, Check, Flame, ChevronDown, ChevronUp, EllipsisVertical, History as HistoryIcon, Lightbulb, Link2, Timer, Trash2, Trophy, Unlink, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { choose, confirmDialog, toast as showToast } from '../components/Dialogs'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import ExercisePicker from '../components/ExercisePicker'
import Header from '../components/Header'
import RestTimer, { startRest, stopRest } from '../components/RestTimer'
import SubstituteSheet from '../components/SubstituteSheet'
import { ExerciseName, TipsSheet } from '../components/TipsCard'
import { describeSet, fmtDuration, fmtKg, parseDuration, parseNum } from '../lib/format'
import { RATING_LABEL, ratingFromRpe, recommend, weightStep } from '../lib/progression'
import { deloadActive, deloadWeight } from '../lib/deload'
import { blockLabel, blocks } from '../lib/superset'
import { fetchHistory, recordsBroken, withSession, type History } from '../lib/records'
import { useApp } from '../lib/store'
import type { Exercise, Rating, WorkoutSet } from '../lib/types'
import {
  addExercise, addSet, applyValues, discardLocal, pendingAutoSets, rateExercise, fillFromPrevious, finishLocal, loadDraft, moveExercise, removeExercise, removeSet,
  swapExercise, toggleSuperset, updateSet, useDraft, type DraftExercise, type DraftSet,
  propagateValues, addWarmups, warmupPlan,
} from '../lib/workout'
import { areaLabel, injuriesOf, injuryHits } from '../lib/injuries'
import { rpeEnabled } from '../components/BodyLog'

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
  const [deload] = useState(() => deloadActive())

  useEffect(() => {
    loadDraft(id!)
      .then((d) => setStatus(!d ? 'missing' : d.finished_at && !d.editing ? 'finished' : 'ok'))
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
      // deload hét: ~10%-kal kisebb munkasúly, és bővítésnél kevesebb sorozat
      if (rec && deload && ex.tracking_type === 'weight_reps') {
        const work = rec.sets.filter((v) => !v.is_warmup).length
        const keep = rec.sets.length - work + Math.max(1, Math.ceil(work * 0.6))
        rec.sets = rec.sets.slice(0, se.sets.length > 1 ? rec.sets.length : keep).map((v) => v.is_warmup || v.weight_kg == null ? v : { ...v, weight_kg: deloadWeight(v.weight_kg, weightStep(ex, v.weight_kg)) || v.weight_kg })
      }
      if (rec) applyValues(s.id, se.id, rec.sets, true)
      else if (se.target && (se.target.reps != null || se.target.kg != null))
        applyValues(s.id, se.id, se.sets.map(() => ({ reps: se.target!.reps, weight_kg: se.target!.kg, distance_m: null, duration_s: null, is_warmup: false })))
      else applyValues(s.id, se.id, [])
    }
  }, [s, hist, exerciseById, deload])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(t)
  }, [toast])

  if (err) return <p className="p-6 text-red-400">{err}</p>
  if (status === 'loading') return <p className="p-6 text-zinc-500">Betöltés…</p>
  if (status === 'finished' || (s && ((s.finished_at && !s.editing) || s.member_id !== me!.id))) return <Navigate to={`/session/${id}`} replace />
  if (!s) return <p className="p-6 text-zinc-500">Ez az edzés nem létezik.</p>

  const editing = Boolean(s.editing)
  const groups = s.session_exercises.map((x) => x.superset_group)

  async function finish() {
    ;(document.activeElement as HTMLElement | null)?.blur()
    await new Promise((r) => setTimeout(r, 50)) // a blur-mentés lefusson
    if (editing) {
      if (finishLocal(s!.id, true)) {
        showToast(s!.retro ? 'Utólagos edzés elmentve.' : 'Javítás elmentve.', { tone: 'ok' })
        nav(`/session/${s!.id}`, { replace: true })
      } else if (await confirmDialog('Egy sorozat sem maradt az edzésben', { body: 'Törlöd az egész edzést?', ok: 'Edzés törlése', danger: true })) {
        discardLocal(s!.id)
        nav('/', { replace: true })
      }
      return
    }
    const auto = pendingAutoSets(s!.id)
    const all = s!.session_exercises.flatMap((se) => se.sets)
    // kipipált vagy kézzel beírt sorozatok: ezek mindenképp mentődnek
    const done = all.filter((x) => x.done || (!x.auto && (x.reps != null || x.distance_m != null || x.duration_s != null))).length
    let includeAuto = false
    if (auto > 0) {
      const v = await choose('Edzés befejezése', [
        { value: 'all', label: `Mindet mentem (${done + auto} sorozat)`, tone: 'primary' },
        ...(done > 0 ? [{ value: 'done', label: `Ajánlottak nélkül (${done})`, tone: 'plain' as const }] : []),
        { value: 'back', label: 'Vissza az edzéshez', tone: 'plain' },
      ], `${auto} sorozat ki van töltve (ajánlás / előző érték), de nincs kipipálva. Ezeket is elvégezted?`)
      if (v === 'back' || v === null) return
      includeAuto = v === 'all'
    } else if (!(await confirmDialog('Befejezed az edzést?', { body: `${done} sorozat · ${fmtDuration(elapsed)}`, ok: 'Befejezés', cancel: 'Vissza az edzéshez' }))) return
    if (finishLocal(s!.id, includeAuto)) {
      stopRest()
      nav(`/session/${s!.id}`, { replace: true })
      return
    }
    if (await confirmDialog('Egy sorozatba sincs beírva érték', { body: 'Elveted az edzést?', ok: 'Edzés elvetése', danger: true })) discard(true)
  }

  async function discard(skipConfirm = false) {
    if (!skipConfirm && !(await confirmDialog('Elveted ezt az edzést?', { body: 'Minden rögzített sorozat törlődik.', ok: 'Edzés elvetése', danger: true }))) return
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
        title={s.retro
          ? <span className="block leading-tight">{s.name}<span className="block text-xs font-normal text-zinc-400">Utólagos · {new Date(s.started_at).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric', weekday: 'short' })}</span></span>
          : editing
          ? <span>Javítás: {s.name}</span>
          : <span>{s.name} <span className="ml-2 inline-flex items-center gap-1 align-middle text-sm font-normal text-zinc-400 tabular"><Timer size={14} />{fmtDuration(elapsed)}</span></span>}
        right={
          <div className="relative flex items-center gap-1">
            <button className="btn px-3 py-2" onClick={finish}>{editing ? 'Mentés' : 'Kész'}</button>
            {(!editing || s.retro) && <button className="ml-2 icon-btn text-zinc-300" onClick={() => setMenu(!menu)} aria-label="Továbbiak"><EllipsisVertical size={20} /></button>}
            {menu && (!editing || s.retro) && (
              <div className="absolute right-0 top-11 z-20 w-56 rounded-xl border border-line-2 bg-panel-2 p-1 shadow-xl" onClick={() => setMenu(false)}>
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-red-400 active:bg-red-500/10" onClick={() => discard()}><Trash2 size={16} /> Edzés elvetése</button>
              </div>
            )}
          </div>
        }
      />
      <div className="space-y-3 p-3 pb-32">
        {s.retro && <p className="text-sm text-zinc-400">Utólagos edzés: add hozzá a gyakorlatokat, írd be, amit csináltál (a szürke számok a legutóbbi értékek, pipálással átveszed őket), majd nyomd meg a Mentés gombot.</p>}
        {deload && !editing && <p className="rounded-xl border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-sm text-sky-200">Deload hét: a súlyok kb. 10%-kal lejjebb, a sorozatok kb. 60%-a elég. Hagyj 3-4 ismétlést tartalékban, a cél a pihenés.</p>}
        {editing && !s.retro && <p className="text-sm text-zinc-400">A befejezett edzést javítod: írd át az értékeket, törölj vagy adj hozzá sorozatot, majd nyomd meg a Mentés gombot.</p>}
        {blocks(groups).map((b) => {
          const items = s.session_exercises.slice(b.start, b.start + b.len)
          const cards = items.map((se, k) => {
            const i = b.start + k
            const ex = exerciseById(se.exercise_id)
            if (!ex) return null
            return (
              <div key={se.id}>
                {k > 0 && <LinkToggle linked onClick={() => toggleSuperset(s.id, i - 1)} />}
                <ExerciseBlock
                  key={se.id}
                  sessionId={s.id}
                  se={se}
                  ex={ex}
                  prev={hist?.prev[se.exercise_id] ?? []}
                  lastRating={hist?.rating?.[se.exercise_id] ?? ratingFromRpe(hist?.prev[se.exercise_id] ?? [])}
                  best={hist?.bests[se.exercise_id]}
                  onSwap={() => setSwapping(se)}
                  onError={(m) => showToast(m, { tone: 'error' })}
                  onRecord={setToast}
                  onMove={(dir) => moveExercise(s.id, se.id, dir)}
                  canUp={i > 0}
                  canDown={i < s.session_exercises.length - 1}
                  showWarmupTip={i === 0}
                  noRest={b.len > 1 && i < b.start + b.len - 1}
                />
              </div>
            )
          })
          const next = b.start + b.len
          return (
            <div key={items[0].id}>
              {b.len > 1 ? (
                <div className="space-y-0 rounded-3xl border border-accent/35 bg-accent/[0.04] p-1.5">
                  <div className="px-2 pb-1.5 pt-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-accent"><Link2 size={14} /> {blockLabel(b.len)} · {b.len} gyakorlat</div>
                    <div className="text-[11px] text-zinc-400">Felváltva, sorozatonként egymás után; pihenő csak a kör végén.</div>
                  </div>
                  {cards}
                </div>
              ) : cards}
              {next < s.session_exercises.length && <LinkToggle linked={false} onClick={() => toggleSuperset(s.id, next - 1)} />}
            </div>
          )
        })}
        <button className="btn-secondary w-full" onClick={() => setPicking({})}>+ Gyakorlat hozzáadása</button>
        <button className="btn w-full" onClick={finish}><Check size={18} strokeWidth={2.5} /> {s.retro ? 'Edzés mentése' : editing ? 'Javítás mentése' : 'Edzés befejezése'}</button>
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

/** Két gyakorlat közti kapcsoló: szuperszetté fűzés vagy szétválasztás. */
function LinkToggle({ linked, onClick }: { linked: boolean; onClick: () => void }) {
  return (
    <div className="flex justify-center py-1">
      <button
        className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] transition active:scale-95 ${linked ? 'text-accent/80' : 'text-zinc-600'}`}
        onClick={onClick}
        title={linked ? 'Szétválasztás' : 'Szuperszett a következővel'}
      >
        {linked ? <><Unlink size={12} /> szétválasztás</> : <><Link2 size={12} /> szuperszett</>}
      </button>
    </div>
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

const WARMUP_TIP = 'edzesnaplo.tip.warmup'

function ExerciseBlock({ sessionId, se, ex, prev, lastRating, best, onSwap, onError, onRecord, onMove, canUp, canDown, showWarmupTip, noRest }: {
  sessionId: string
  se: DraftExercise
  ex: Exercise
  prev: WorkoutSet[]
  lastRating: Rating | null
  best: History['bests'][string] | undefined
  onSwap: () => void
  onError: (msg: string) => void
  onRecord: (msg: string) => void
  onMove: (dir: -1 | 1) => void
  canUp: boolean
  canDown: boolean
  showWarmupTip: boolean
  /** szuperszettben nem az utolsó: a sorozat után nincs pihenő */
  noRest?: boolean
}) {
  const [tip, setTip] = useState(() => showWarmupTip && !localStorage.getItem(WARMUP_TIP))
  const [tips, setTips] = useState(false)
  function remove() {
    const undo = removeExercise(sessionId, se.id)
    if (undo) showToast(`${ex.name} törölve.`, { action: { label: 'Visszavonás', run: undo } })
  }
  const canFill = prev.length > 0 && se.sets.some((x) => !x.done)
  const target = se.target
  const rec = recommend(ex, prev, lastRating)
  const recText = rec && rec.note !== 'Mint legutóbb' && rec.sets.find((x) => !x.is_warmup)
  // bemelegítés: a munkasúlyból (beírt / ajánlott / legutóbbi / cél) számolt felvezető sorozatok
  const workKg = Number(se.sets.find((x) => !x.is_warmup && x.weight_kg)?.weight_kg ?? (recText ? recText.weight_kg : null) ?? prev.filter((x) => !x.is_warmup).at(-1)?.weight_kg ?? target?.kg ?? 0)
  const warmPlan = ex.tracking_type === 'weight_reps' && !se.sets.some((x) => x.is_warmup || x.done) ? warmupPlan(workKg, ex.equipment) : []
  const prevWork = prev.filter((x) => !x.is_warmup)
  const { me } = useApp()
  const hurts = injuryHits(ex, injuriesOf(me))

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
          <h2 className="font-semibold"><ExerciseName ex={ex} className="underline decoration-zinc-700 decoration-dotted underline-offset-4" /></h2>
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
        <div className="flex shrink-0 items-center">
          {canUp && <button className="icon-btn text-zinc-500" onClick={() => onMove(-1)} aria-label="Feljebb"><ChevronUp size={18} /></button>}
          {canDown && <button className="icon-btn text-zinc-500" onClick={() => onMove(1)} aria-label="Lejjebb"><ChevronDown size={18} /></button>}
          <button className="icon-btn" onClick={remove} aria-label="Gyakorlat törlése"><X size={18} /></button>
        </div>
      </div>
      {hurts.length > 0 && (
        <button className={`flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left text-xs ${hurts.some((h) => h.level === 'erős') ? 'border-red-400/40 bg-red-400/5 text-red-200' : 'border-amber-400/40 bg-amber-400/5 text-amber-200'}`} onClick={onSwap}>
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span>{hurts.map((h) => areaLabel(h.area)).join(', ')}: fájdalmat jeleztél, ez a gyakorlat terheli. {hurts.some((h) => h.level === 'erős') ? 'Inkább cseréld le' : 'Könnyebb súllyal, figyelve csináld, vagy cseréld le'} – koppints a helyettesítéshez.</span>
        </button>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="chip flex items-center gap-1.5 text-xs" onClick={onSwap} aria-label="Gyakorlat cseréje">
          <ArrowLeftRight size={13} /> Helyettesítés
        </button>
        <button className="chip flex items-center gap-1.5 text-xs" onClick={() => setTips(true)} aria-label="Technikai tippek">
          <Lightbulb size={13} /> Technika
        </button>
        {tips && <TipsSheet ex={ex} onClose={() => setTips(false)} />}
        {warmPlan.length > 0 && (
          <button className="chip flex items-center gap-1.5 text-xs" onClick={() => { addWarmups(sessionId, se.id, warmPlan); showToast(`Bemelegítés: ${warmPlan.map((w) => `${fmtKg(w.weight_kg)}×${w.reps}`).join(', ')}`) }}
            aria-label="Bemelegítő sorozatok hozzáadása">
            <Flame size={13} className="text-amber-400" /> Bemelegítés
          </button>
        )}
        {canFill && (
          <button className="chip flex items-center gap-1.5 text-xs" onClick={() => fillFromPrevious(sessionId, se.id, prev)}>
            <HistoryIcon size={13} /> Mint legutóbb
          </button>
        )}
      </div>
      <div className="space-y-1.5">
        {se.sets.map((set, i) => {
          // a munkasorozatok sorszáma és a „legutóbb” párja a bemelegítők nélkül számít
          const wi = se.sets.slice(0, i).filter((x) => !x.is_warmup).length
          return (
          <SetRow
            key={set.id}
            sessionId={sessionId}
            ex={ex}
            set={set}
            index={wi}
            hint={set.is_warmup ? undefined : prevWork[wi] ?? prevWork.at(-1) ?? prev.at(-1) ?? (i > 0 ? se.sets[i - 1] : undefined) ?? (target ? { reps: target.reps, weight_kg: target.kg } : undefined)}
            records={set.done ? recordsBroken(ex, set, best) : []}
            noRest={noRest}
            onDone={(done) => {
              const broken = recordsBroken(ex, done, withSession(best, se.sets.filter((x) => x.id !== set.id && x.done)))
              if (broken.length) onRecord(`${ex.name}: ${describeSet(ex, done)} – ${broken.join(', ')}`)
            }}
            onError={onError}
          />
          )
        })}
      </div>
      {tip && (
        <p className="flex items-start gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs text-zinc-400">
          <span className="flex-1">Tipp: a „Bemelegítés” gomb a munkasúlyodból felvezető sorozatokat tesz be (B), de a sorozat számára koppintva is bemelegítőnek jelölheted. A bemelegítő nem számít a rekordokba és a statisztikába.</span>
          <button className="text-accent" onClick={() => { localStorage.setItem(WARMUP_TIP, '1'); setTip(false) }}>Értem</button>
        </p>
      )}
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

function SetRow({ sessionId, ex, set, index, hint, records, onDone, onError, noRest }: {
  sessionId: string
  ex: Exercise
  set: DraftSet
  index: number
  hint?: Partial<WorkoutSet>
  records: string[]
  onDone: (s: WorkoutSet) => void
  onError: (msg: string) => void
  noRest?: boolean
}) {
  const t = ex.tracking_type
  const [rpeOn] = useState(rpeEnabled)
  const [reps, setReps] = useState(num(set.reps))
  const [kg, setKg] = useState(num(set.weight_kg))
  const [km, setKm] = useState(set.distance_m == null ? '' : String(Number(set.distance_m) / 1000))
  const [time, setTime] = useState(set.duration_s == null ? '' : fmtDuration(set.duration_s))

  // külső változás (pl. „Mint legutóbb”, értékelés) után frissítjük a mezőket, de soha nem azt,
  // amelyikben épp gépelsz: így a mentés és az automatikus kitöltés nem tud „belegépelni”.
  // Ha a mező már ezt az értéket jelenti (pl. épp „12,” van begépelve), akkor sem írjuk felül.
  const focused = useRef<string | null>(null)
  // a kézzel kiürített mezőbe pipáláskor sem kerül vissza az ajánlott érték
  // (a kézzel írt sorozat üres mezői újranyitás után is üresnek számítanak)
  const [cleared, setCleared] = useState<Set<string>>(() => new Set(set.manual
    ? [set.reps == null && 'reps', set.weight_kg == null && 'kg', set.distance_m == null && 'km', set.duration_s == null && 'time'].filter((x): x is string => Boolean(x))
    : []))
  const same = (v: string, n: number | null | undefined) => parseNum(v) === (n == null ? null : Number(n))
  const sync = (f: string, external: unknown, setter: (fn: (v: string) => string) => void, fn: (v: string) => string) => {
    if (focused.current === f) return
    setter(fn)
    // ha kívülről (pl. „Mint legutóbb”) érték került bele, már nem számít kiürítettnek
    if (external != null) setCleared((c) => { if (!c.has(f)) return c; const n = new Set(c); n.delete(f); return n })
  }
  useEffect(() => sync('reps', set.reps, setReps, (v) => (same(v, set.reps) ? v : num(set.reps))), [set.reps])
  useEffect(() => sync('kg', set.weight_kg, setKg, (v) => (same(v, set.weight_kg) ? v : num(set.weight_kg))), [set.weight_kg])
  useEffect(() => sync('km', set.distance_m, setKm, (v) => (same(v, set.distance_m == null ? null : Number(set.distance_m) / 1000) ? v : set.distance_m == null ? '' : String(Number(set.distance_m) / 1000))), [set.distance_m])
  useEffect(() => sync('time', set.duration_s, setTime, (v) => (parseDuration(v) === (set.duration_s ?? null) ? v : set.duration_s == null ? '' : fmtDuration(set.duration_s))), [set.duration_s])

  const hints = useMemo(() => ({
    reps: num(hint?.reps),
    kg: num(hint?.weight_kg),
    km: hint?.distance_m == null ? '' : String(Number(hint.distance_m) / 1000),
    time: hint?.duration_s == null ? '' : fmtDuration(hint.duration_s),
  }), [hint])

  function values(fillFromHint: boolean): Partial<WorkoutSet> {
    const pick = (f: string, v: string, h: string) => (v.trim() === '' && fillFromHint && !cleared.has(f) ? h : v)
    const p: Partial<WorkoutSet> = {}
    if (t === 'weight_reps' || t === 'reps') {
      p.reps = parseNum(pick('reps', reps, hints.reps))
      p.weight_kg = parseNum(pick('kg', kg, hints.kg))
    }
    if (t === 'distance_time') {
      const k = parseNum(pick('km', km, hints.km))
      p.distance_m = k == null ? null : Math.round(k * 1000)
    }
    if (t === 'distance_time' || t === 'time') p.duration_s = parseDuration(pick('time', time, hints.time))
    return p
  }

  function toggleDone() {
    if (set.done) return updateSet(sessionId, set.id, { done: false })
    const p = values(true)
    const ok = t === 'weight_reps' || t === 'reps' ? p.reps != null : t === 'time' ? p.duration_s != null : p.distance_m != null || p.duration_s != null
    if (!ok) return onError('Add meg az értékeket a sorozathoz.')
    updateSet(sessionId, set.id, { ...p, done: true })
    propagateValues(sessionId, set.id)
    if (ex.category !== 'cardio' && !noRest) startRest(ex.id)
    navigator.vibrate?.(15)
    onDone({ ...set, ...p, done: true })
  }

  // gépelés közben is mentünk (kis késleltetéssel), hogy a telefon lezárásakor se vesszen el a beírt érték
  const latest = useRef<() => void>(() => {})
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const t = setTimeout(() => latest.current(), 700)
    return () => clearTimeout(t)
  }, [reps, kg, km, time])

  function blur() {
    const p = values(false)
    const changed = (Object.keys(p) as (keyof WorkoutSet)[]).some((k) => (p[k] ?? null) !== (set[k] == null ? null : Number(set[k])))
    if (changed) {
      updateSet(sessionId, set.id, p, true)
      propagateValues(sessionId, set.id)
    }
  }

  latest.current = blur

  const field = (f: string, value: string, setter: (v: string) => void, placeholder: string, label: string, mode: 'decimal' | 'numeric' | 'text' = 'decimal') => (
    <label className="flex min-w-0 flex-1 items-center gap-1">
      <input
        className={`w-full min-w-0 px-2 py-2 text-center placeholder:text-zinc-600 ${set.auto ? 'text-zinc-400' : ''}`}
        inputMode={mode}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        placeholder={cleared.has(f) ? '' : placeholder}
        onFocus={() => { focused.current = f }}
        onChange={(e) => {
          const v = e.target.value
          setter(v)
          setCleared((c) => {
            const has = c.has(f)
            if ((v.trim() === '') === has) return c
            const n = new Set(c)
            if (has) n.delete(f); else n.add(f)
            return n
          })
        }}
        onBlur={() => { focused.current = null; blur() }}
      />
      <span className="shrink-0 text-xs text-zinc-500">{label}</span>
    </label>
  )

  const showRpe = rpeOn && set.done && !set.is_warmup && (t === 'weight_reps' || t === 'reps')
  return (
    <div className={`rounded-xl ${set.done ? 'bg-emerald-500/10' : ''}`}>
    <div className="flex items-center gap-2 px-1">
      <button
        className={`relative w-7 shrink-0 text-center text-sm font-semibold ${set.is_warmup ? 'text-amber-400' : 'text-zinc-400'}`}
        title="Bemelegítő sorozat be/ki"
        onClick={() => updateSet(sessionId, set.id, { is_warmup: !set.is_warmup })}
      >
        {records.length > 0 ? <Trophy size={16} className="mx-auto text-amber-400" aria-label={`Rekord: ${records.join(', ')}`} /> : set.is_warmup ? 'B' : index + 1}
      </button>
      {t === 'weight_reps' && <>{field('kg', kg, setKg, hints.kg, 'kg')}{field('reps', reps, setReps, hints.reps, 'ism', 'numeric')}</>}
      {t === 'reps' && <>{field('reps', reps, setReps, hints.reps, 'ism', 'numeric')}{field('kg', kg, setKg, hints.kg, '+kg')}</>}
      {t === 'distance_time' && <>{field('km', km, setKm, hints.km, 'km')}{field('time', time, setTime, hints.time || 'pp:mm', 'idő', 'text')}</>}
      {t === 'time' && field('time', time, setTime, hints.time || 'pp:mm', 'idő', 'text')}
      <button
        className={`h-10 w-10 shrink-0 rounded-lg text-lg ${set.done ? 'bg-emerald-500 text-zinc-950' : 'bg-white/5 text-zinc-400'}`}
        onClick={toggleDone}
        aria-label="Sorozat kész"
      ><Check size={18} strokeWidth={2.5} className="mx-auto" /></button>
      <button
        className="ml-1 flex h-10 w-7 shrink-0 items-center justify-center text-zinc-600"
        onClick={() => {
          const undo = removeSet(sessionId, set.id)
          if (undo) showToast(`${index + 1}. sorozat törölve.`, { action: { label: 'Visszavonás', run: undo } })
        }}
        aria-label="Sorozat törlése"
      ><X size={16} /></button>
    </div>
    {showRpe && (
      <div className="flex items-center gap-1 px-2 pb-1.5 pl-10">
        <span className="mr-1 text-[10px] uppercase tracking-wide text-zinc-500">RPE</span>
        {[6, 7, 8, 9, 10].map((n) => (
          <button key={n} className={`h-6 flex-1 rounded-md text-xs tabular ${Number(set.rpe) === n ? 'bg-accent font-semibold text-black' : 'bg-white/5 text-zinc-400'}`}
            aria-pressed={Number(set.rpe) === n} aria-label={`RPE ${n}`}
            onClick={() => updateSet(sessionId, set.id, { rpe: Number(set.rpe) === n ? null : n })}>{n}</button>
        ))}
      </div>
    )}
    </div>
  )
}
