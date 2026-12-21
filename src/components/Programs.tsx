/**
 * Kész programok és futóiskolák: böngészés, részletes lebontás, átvétel heti tervként,
 * illetve futóterv indítása (a haladást a rögzített futásokból számoljuk).
 */
import { BookOpen, Check, ChevronDown, Clock, Dumbbell, Footprints, Link2, Play, Square } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchFinishedSessions, fetchPlans } from '../lib/api'
import { withCache } from '../lib/cache'
import { defaultWeekdays, WEEKDAYS, WEEKDAYS_SHORT } from '../lib/planner'
import { areaLabel, injuriesOf, injuryHits } from '../lib/injuries'
import { plannedMuscleSets } from '../lib/muscleSets'
import { dayMinutes, EQUIP_LABEL, LEVEL_STYLE, lengthOf, minutesText, PROGRAMS, resolveExercise, type Equip, type Length, type Level, type Program } from '../lib/programs'
import { KIND_LABEL, KIND_STYLE, RUN_PLANS, weekIndex, weekStartOf, type RunPlan } from '../lib/runPlans'
import { useStartWorkout } from '../lib/start'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'
import type { Exercise, SessionFull } from '../lib/types'
import { newId } from '../lib/workout'
import { confirmDialog, toast, useBackToClose } from './Dialogs'
import { runsOf } from './Running'
import { ExerciseName } from './TipsCard'

export default function Programs() {
  const [prog, setProg] = useState<Program | null>(null)
  const [run, setRun] = useState<RunPlan | null>(null)
  const [runLevel, setRunLevel] = useState<Level | null>(null)
  const { me } = useApp()
  return (
    <div className="space-y-4 p-3">
      {me!.run_plan && <RunPlanCard />}
      <section className="space-y-2">
        <h2 className="label flex items-center gap-1.5"><Dumbbell size={13} /> Edzésprogramok</h2>
        <p className="text-xs text-zinc-500">Kész, átgondolt felépítés. Átvételkor a napokból sablonok, a beosztásból heti terv lesz; utána bármit átírhatsz.</p>
        <ProgramList onOpen={setProg} />
      </section>
      <section className="space-y-2">
        <h2 className="label flex items-center gap-1.5"><Footprints size={13} /> Futóiskola</h2>
        <p className="text-xs text-zinc-500">Hétről hétre felépített futótervek. A futásaidat ugyanúgy rögzíted, az app magától számolja, hol tartasz.</p>
        <Filter value={runLevel} onChange={setRunLevel} options={LEVELS} all="Minden szint" />
        {RUN_PLANS.filter((r) => !runLevel || r.level === runLevel).map((r) => (
          <button key={r.id} className="card w-full space-y-1 p-3 text-left active:bg-white/5" onClick={() => setRun(r)}>
            <div className="flex items-center gap-2">
              <span className="flex-1 font-semibold">{r.name}</span>
              {me!.run_plan?.id === r.id && <span className="chip-on px-2 py-0 text-[11px]">folyamatban</span>}
              <span className={`rounded-full border px-2 py-0.5 text-[11px] ${LEVEL_STYLE[r.level]}`}>{r.level}</span>
            </div>
            <div className="text-xs text-zinc-400">{r.weeks.length} hét · heti {r.perWeek} futás{r.tag ? ` · ${r.tag}` : ''}</div>
            <div className="text-sm text-zinc-300">{r.goal}</div>
          </button>
        ))}
      </section>
      {prog && <ProgramSheet p={prog} onClose={() => setProg(null)} />}
      {run && <RunPlanSheet r={run} onClose={() => setRun(null)} />}
    </div>
  )
}

const LEVELS: [Level, string][] = [['kezdő', 'Kezdő'], ['középhaladó', 'Középhaladó'], ['haladó', 'Haladó']]
const KINDS = Object.entries(EQUIP_LABEL) as [Equip, string][]
const LENGTHS: [Length, string][] = [['rövid', '≤ 45 perc'], ['közepes', '45–60 perc'], ['hosszú', '60+ perc']]
const DAYS: [string, string][] = [['2', '2 nap'], ['3', '3 nap'], ['4', '4 nap'], ['5', '5+ nap']]

function Filter<T extends string>({ value, onChange, options, all }: { value: T | null; onChange: (v: T | null) => void; options: [T, string][]; all: string }) {
  return (
    <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5">
      <button className={`${value == null ? 'chip-on' : 'chip'} shrink-0 text-xs`} onClick={() => onChange(null)}>{all}</button>
      {options.map(([v, l]) => (
        <button key={v} className={`${value === v ? 'chip-on' : 'chip'} shrink-0 text-xs`} aria-pressed={value === v} onClick={() => onChange(value === v ? null : v)}>{l}</button>
      ))}
    </div>
  )
}

/** Programlista szűrőkkel: szint, eszköz, edzéshossz, heti napok száma. */
function ProgramList({ onOpen }: { onOpen: (p: Program) => void }) {
  const [level, setLevel] = useState<Level | null>(null)
  const [kind, setKind] = useState<Equip | null>(null)
  const [len, setLen] = useState<Length | null>(null)
  const [days, setDays] = useState<string | null>(null)
  const list = PROGRAMS.filter((p) => (!level || p.level === level) && (!kind || p.kind === kind) && (!len || lengthOf(p) === len)
    && (!days || (days === '5' ? p.days >= 5 : p.days === Number(days))))
  return (
    <div className="space-y-2">
      <div className="space-y-1.5">
        <Filter value={level} onChange={setLevel} options={LEVELS} all="Minden szint" />
        <Filter value={kind} onChange={setKind} options={KINDS} all="Minden eszköz" />
        <Filter value={len} onChange={setLen} options={LENGTHS} all="Bármilyen hossz" />
        <Filter value={days} onChange={setDays} options={DAYS} all="Bármennyi nap" />
      </div>
      <p className="text-[11px] text-zinc-500">{list.length} program{list.length < PROGRAMS.length ? ` a ${PROGRAMS.length}-ból` : ''}</p>
      {list.length === 0 && <p className="card p-3 text-sm text-zinc-400">Ilyen kombináció nincs. Lazíts egy szűrőn.</p>}
      {list.map((p) => (
        <button key={p.id} className="card w-full space-y-1 p-3 text-left active:bg-white/5" onClick={() => onOpen(p)}>
          <div className="flex items-center gap-2">
            <span className="flex-1 font-semibold">{p.name}</span>
            <span className="rounded-full border border-line-2 px-2 py-0.5 text-[11px] text-zinc-300">{EQUIP_LABEL[p.kind]}</span>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] ${LEVEL_STYLE[p.level]}`}>{p.level}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-400">
            <span>heti {p.days} nap</span><span>·</span>
            <span className="flex items-center gap-1"><Clock size={11} />{minutesText(p)}</span><span>·</span>
            <span>{p.weeks}</span>
          </div>
          <div className="text-sm text-zinc-300">{p.goal}</div>
        </button>
      ))}
    </div>
  )
}

function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useBackToClose(onClose)
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div className="mx-auto max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700" />
        {children}
      </div>
    </div>
  )
}

function DayPicker({ value, onChange, max }: { value: number[]; onChange: (v: number[]) => void; max: number }) {
  return (
    <div className="grid grid-cols-7 gap-1">
      {WEEKDAYS_SHORT.map((d, i) => {
        const on = value.includes(i + 1)
        return (
          <button key={d} className={`${on ? 'chip-on' : 'chip'} px-0 py-2 text-center`} aria-label={WEEKDAYS[i]} aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== i + 1) : value.length >= max ? value : [...value, i + 1].sort())}>{d}</button>
        )
      })}
    </div>
  )
}

/** Program részletei és átvétele heti tervként. */
function ProgramSheet({ p, onClose }: { p: Program; onClose: () => void }) {
  const { me, exercises } = useApp()
  const nav = useNavigate()
  const injuries = injuriesOf(me)
  const byName = useMemo(() => new Map(exercises.map((e) => [e.name.toLowerCase(), e])), [exercises])
  const [weekdays, setWeekdays] = useState(defaultWeekdays(p.rotation.length))
  const [hasActive, setHasActive] = useState(false)
  const [makeActive, setMakeActive] = useState(true)
  const [busy, setBusy] = useState(false)
  useEffect(() => { fetchPlans(me!.id).then((ps) => { const a = Boolean(ps?.some((x) => x.active)); setHasActive(a); setMakeActive(!a) }).catch(() => {}) }, [me])

  async function adopt() {
    if (weekdays.length !== p.rotation.length) return toast(`Válassz ki ${p.rotation.length} napot.`, { tone: 'error' })
    setBusy(true)
    const tplIds = new Map(p.dayList.map((d) => [d.key, newId()]))
    const planId = newId()
    try {
      must(await db().from('templates').insert(p.dayList.map((d) => ({ id: tplIds.get(d.key), member_id: me!.id, name: d.name, notes: `${p.name} · ${d.focus}` }))))
      const rows = p.dayList.flatMap((d) => d.exercises
        .map((pe) => ({ pe, ex: resolveExercise(pe, byName) }))
        .filter((x): x is { pe: typeof x.pe; ex: Exercise } => Boolean(x.ex))
        .map(({ pe, ex }, k) => ({
          template_id: tplIds.get(d.key), exercise_id: ex.id, position: k, target_sets: pe.s, target_reps: pe.r,
          superset_group: pe.ss ?? null,
        })))
      // a szuperszett oszlop a 012-es SQL-lel jön; ha még nincs, nélküle mentjük
      const ins = await db().from('template_exercises').insert(rows)
      if (ins.error) {
        if (!/superset_group|column|schema cache/i.test(ins.error.message)) throw new Error(ins.error.message)
        must(await db().from('template_exercises').insert(rows.map(({ superset_group: _s, ...r }) => r)))
      }
      const active = makeActive || !hasActive
      if (active) must(await db().from('plans').update({ active: false }).eq('member_id', me!.id))
      must(await db().from('plans').insert({ id: planId, member_id: me!.id, name: p.name, active }))
      const sorted = [...weekdays].sort()
      must(await db().from('plan_days').insert(p.rotation.map((key, i) => ({ plan_id: planId, template_id: tplIds.get(key), weekday: sorted[i], position: i }))))
      toast(`${p.name} átvéve${active ? ', ez az aktív heti terved' : ''}.`, { tone: 'ok' })
      onClose()
      nav(`/plan?plan=${planId}`)
    } catch (e) {
      await db().from('plans').delete().eq('id', planId)
      await db().from('templates').delete().in('id', [...tplIds.values()])
      const msg = (e as Error).message
      toast(msg.includes('plan') ? 'A heti tervhez először le kell futtatni a 004-es SQL frissítést.' : msg, { tone: 'error' })
      setBusy(false)
    }
  }

  return (
    <Sheet onClose={onClose}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-lg font-semibold">{p.name}</h2>
        <span className={`rounded-full border px-2 py-0.5 text-[11px] ${LEVEL_STYLE[p.level]}`}>{p.level}</span>
      </div>
      <p className="mt-1 text-xs text-zinc-400">heti {p.days} nap · {minutesText(p)} / edzés · {p.weeks}</p>
      <p className="text-xs text-zinc-400">{EQUIP_LABEL[p.kind]} · {p.equipment}</p>
      <p className="mt-2 text-sm text-zinc-200">{p.summary}</p>

      <h3 className="label mb-1 mt-4">Miért így?</h3>
      <ul className="space-y-1 text-sm text-zinc-300">{p.why.map((w) => <li key={w} className="flex gap-2"><span className="text-accent">•</span>{w}</li>)}</ul>

      <h3 className="label mb-1 mt-4">Napok</h3>
      <div className="space-y-2">
        {p.dayList.map((d) => (
          <div key={d.key} className="rounded-2xl border border-line bg-panel-2 p-3">
            <div className="flex items-baseline gap-2"><span className="flex-1 font-semibold">{d.name}</span><span className="flex items-center gap-1 text-xs text-zinc-500"><Clock size={11} />~{dayMinutes(d)} perc</span></div>
            <div className="mb-1.5 text-xs text-zinc-500">{d.focus}</div>
            <ol className="space-y-1 text-sm">
              {d.exercises.map((pe, i) => {
                const ex = resolveExercise(pe, byName)
                const linkedPrev = i > 0 && pe.ss != null && d.exercises[i - 1].ss === pe.ss
                const hurt = ex ? injuryHits(ex, injuries) : []
                return (
                  <li key={i} className="flex items-baseline gap-2">
                    <span className="w-4 shrink-0 text-xs text-zinc-500">{linkedPrev ? <Link2 size={11} className="text-accent" /> : i + 1}</span>
                    <span className={`flex-1 ${ex ? '' : 'text-zinc-500 line-through'}`}>{ex ? <ExerciseName ex={ex} /> : (Array.isArray(pe.n) ? pe.n[0] : pe.n)}{hurt.length > 0 && <span className={`ml-1.5 text-[11px] ${hurt.some((h) => h.level === 'erős') ? 'text-red-300' : 'text-amber-300'}`}>⚠ {hurt.map((h) => areaLabel(h.area).toLowerCase()).join(', ')}</span>}</span>
                    <span className="shrink-0 text-right tabular text-zinc-300">{pe.s} × {pe.r ?? pe.note ?? '–'}{pe.r != null && pe.note && <span className="block text-[10px] text-zinc-500">{pe.note}</span>}</span>
                  </li>
                )
              })}
            </ol>
            {d.exercises.some((x) => x.ss) && <p className="mt-1 text-[11px] text-accent/80">A lánccal jelölt gyakorlatok szuperszettben mennek (pihenő a pár után).</p>}
          </div>
        ))}
      </div>

      <h3 className="label mb-1 mt-4">Haladás</h3>
      <p className="text-sm text-zinc-300">{p.progression}</p>

      <ProgramVolume p={p} byName={byName} />

      <h3 className="label mb-1 mt-4">Melyik napokon? ({p.rotation.length})</h3>
      <DayPicker value={weekdays} onChange={setWeekdays} max={p.rotation.length} />
      <p className="mt-1 text-xs text-zinc-500">Sorrend: {p.rotation.map((k) => p.dayList.find((d) => d.key === k)?.name).join(' → ')}</p>
      {hasActive && (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={makeActive} onChange={(e) => setMakeActive(e.target.checked)} /> Legyen ez az aktív heti terv (a mostani félrekerül, nem törlődik)
        </label>
      )}
      <button className="btn mt-4 w-full" disabled={busy} onClick={adopt}><BookOpen size={18} /> {busy ? 'Mentés…' : 'Program átvétele'}</button>
    </Sheet>
  )
}

/** Heti munkasorozatok izomcsoportonként a program beosztása szerint (a heti napok sorrendjével számolva). */
function ProgramVolume({ p, byName }: { p: Program; byName: Map<string, Exercise> }) {
  const rows = useMemo(() => plannedMuscleSets(p.rotation.flatMap((k) => p.dayList.find((d) => d.key === k)?.exercises ?? [])
    .map((pe) => ({ ex: resolveExercise(pe, byName), sets: pe.s }))
    .filter((x): x is { ex: Exercise; sets: number } => Boolean(x.ex))), [p, byName])
  if (!rows.some((r) => r.sets > 0)) return null
  const scale = Math.max(30, ...rows.map((r) => r.sets + 2))
  return (
    <>
      <h3 className="label mb-1 mt-4">Heti sorozat izmonként</h3>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-2 text-xs">
            <span className="w-16 shrink-0 text-zinc-300">{r.label}</span>
            <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-white/5">
              {r.max > 0 && <div className="absolute inset-y-0 bg-accent/15" style={{ left: `${(r.min / scale) * 100}%`, width: `${((r.max - r.min) / scale) * 100}%` }} />}
              <div className="absolute inset-y-0.5 left-0 rounded-full bg-accent/80" style={{ width: `${Math.min(100, (r.sets / scale) * 100)}%` }} />
            </div>
            <span className="w-8 shrink-0 text-right tabular text-zinc-300">{r.sets.toLocaleString('hu-HU')}</span>
          </div>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-zinc-500">A halvány sáv az izomépítéshez ajánlott heti tartomány. {p.level === 'kezdő' ? 'Kezdőként a sáv alja vagy kicsit kevesebb is bőven fejleszt.' : 'A segítő izmok (pl. tricepsz nyomásnál) fél sorozatnak számítanak.'}</p>
    </>
  )
}

const mondayOf = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Futóterv részletei és indítása. */
function RunPlanSheet({ r, onClose }: { r: RunPlan; onClose: () => void }) {
  const { me, reloadMembers } = useApp()
  const [when, setWhen] = useState<'this' | 'next'>(new Date().getDay() >= 4 || new Date().getDay() === 0 ? 'next' : 'this')
  const [weekdays, setWeekdays] = useState(defaultWeekdays(r.perWeek))
  const [open, setOpen] = useState<number | null>(0)
  const [busy, setBusy] = useState(false)
  const current = me!.run_plan?.id === r.id

  async function start() {
    if (me!.run_plan && !current && !(await confirmDialog('Már van futótervet', { body: 'Lecseréled erre? A futásaid megmaradnak.', ok: 'Csere' }))) return
    setBusy(true)
    const monday = mondayOf(new Date())
    if (when === 'next') monday.setDate(monday.getDate() + 7)
    const { error } = await db().from('members').update({ run_plan: { id: r.id, start: ymd(monday), weekdays: [...weekdays].sort() } }).eq('id', me!.id)
    setBusy(false)
    if (error) return toast(/run_plan|column|schema cache/i.test(error.message) ? 'Ehhez futtasd le a 013_run_plan.sql-t a Supabase-ben.' : error.message, { tone: 'error' })
    await reloadMembers()
    toast(`${r.name}: indul! Sok sikert!`, { tone: 'ok' })
    onClose()
  }

  async function stop() {
    if (!(await confirmDialog('Leállítod a futótervet?', { body: 'A futásaid megmaradnak, csak a terv követése áll le.', ok: 'Leállítás', danger: true }))) return
    const { error } = await db().from('members').update({ run_plan: null }).eq('id', me!.id)
    if (error) return toast(error.message, { tone: 'error' })
    await reloadMembers()
    onClose()
  }

  return (
    <Sheet onClose={onClose}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-lg font-semibold">{r.name}</h2>
        <span className={`rounded-full border px-2 py-0.5 text-[11px] ${LEVEL_STYLE[r.level]}`}>{r.level}</span>
      </div>
      <p className="mt-1 text-xs text-zinc-400">{r.weeks.length} hét · heti {r.perWeek} futás · {r.goal}</p>
      <p className="mt-2 text-sm text-zinc-200">{r.summary}</p>
      <p className="mt-1 text-sm text-zinc-400">{r.who}</p>
      <h3 className="label mb-1 mt-4">Tippek</h3>
      <ul className="space-y-1 text-sm text-zinc-300">{r.tips.map((w) => <li key={w} className="flex gap-2"><span className="text-accent">•</span>{w}</li>)}</ul>

      <h3 className="label mb-1 mt-4">Hétről hétre</h3>
      <div className="space-y-1.5">
        {r.weeks.map((w, i) => (
          <div key={i} className="rounded-2xl border border-line bg-panel-2">
            <button className="flex w-full items-center gap-2 px-3 py-2 text-left" onClick={() => setOpen(open === i ? null : i)}>
              <span className="w-12 shrink-0 text-xs font-semibold text-accent">{i + 1}. hét</span>
              <span className="flex-1 text-sm">{w.focus}</span>
              <span className="text-xs text-zinc-500">{w.runs.reduce((a, x) => a + (x.km ?? 0), 0) > 0 ? `${w.runs.reduce((a, x) => a + (x.km ?? 0), 0).toLocaleString('hu-HU')} km` : `${w.runs.reduce((a, x) => a + (x.min ?? 0), 0)} perc`}</span>
              <ChevronDown size={16} className={`text-zinc-500 transition ${open === i ? 'rotate-180' : ''}`} />
            </button>
            {open === i && (
              <ol className="space-y-2 border-t border-line px-3 py-2 text-sm">
                {w.runs.map((x, k) => (
                  <li key={k} className="flex gap-2">
                    <span className={`mt-0.5 h-fit shrink-0 rounded-full border px-1.5 text-[10px] ${KIND_STYLE[x.kind]}`}>{KIND_LABEL[x.kind]}</span>
                    <span className="text-zinc-300">{x.text}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ))}
      </div>

      {current ? (
        <button className="btn-danger mt-4 w-full" onClick={stop}><Square size={16} /> Futóterv leállítása</button>
      ) : (
        <>
          <h3 className="label mb-1 mt-4">Mikor indulsz?</h3>
          <div className="flex gap-2">
            <button className={when === 'this' ? 'chip-on' : 'chip'} onClick={() => setWhen('this')}>Ezen a héten</button>
            <button className={when === 'next' ? 'chip-on' : 'chip'} onClick={() => setWhen('next')}>Jövő hétfőn</button>
          </div>
          <h3 className="label mb-1 mt-3">Melyik napokon futsz? ({r.perWeek})</h3>
          <DayPicker value={weekdays} onChange={setWeekdays} max={r.perWeek} />
          <button className="btn mt-4 w-full" disabled={busy || weekdays.length !== r.perWeek} onClick={start}><Play size={18} /> Elkezdem</button>
        </>
      )}
    </Sheet>
  )
}

/** Az aktív futóterv állása: hanyadik hét, mi a mai / következő futás, hány futás van meg a héten. */
export function RunPlanCard() {
  const { me, exerciseById, exercises } = useApp()
  const start = useStartWorkout()
  const [sessions, setSessions] = useState<SessionFull[] | null>(null)
  const [show, setShow] = useState(false)
  const rp = me!.run_plan
  const plan = RUN_PLANS.find((x) => x.id === rp?.id)
  useEffect(() => {
    if (!rp) return
    withCache(`runplan.${me!.id}`, () => fetchFinishedSessions({ memberId: me!.id, limit: 60 })).then(setSessions).catch(() => setSessions([]))
  }, [me, rp])
  if (!rp || !plan) return null

  const wi = weekIndex(rp.start)
  const runExercise = exercises.find((e) => e.name === 'Futás')
  if (wi < 0) {
    return (
      <section className="card space-y-1 p-3">
        <div className="flex items-center gap-2"><Footprints size={18} className="text-accent" /><h2 className="flex-1 font-semibold">{plan.name}</h2></div>
        <p className="text-sm text-zinc-400">Hétfőn indul az első hét: {plan.weeks[0].focus.toLowerCase()}. Addig pihenj!</p>
      </section>
    )
  }
  const finished = wi >= plan.weeks.length
  const week = plan.weeks[Math.min(wi, plan.weeks.length - 1)]
  const ws = weekStartOf(rp.start, Math.min(wi, plan.weeks.length - 1))
  const we = new Date(ws.getTime() + 7 * 864e5)
  const runs = sessions ? runsOf(sessions, me!.id, exerciseById).filter((r) => { const t = Date.parse(r.date); return t >= ws.getTime() && t < we.getTime() }) : []
  const done = Math.min(runs.length, week.runs.length)
  const next = week.runs[done]
  const todayWd = ((new Date().getDay() + 6) % 7) + 1
  const today = new Date().toDateString()
  const ranToday = runs.some((r) => new Date(r.date).toDateString() === today)
  const runDay = rp.weekdays?.includes(todayWd) && !ranToday
  const pct = Math.round(((Math.min(wi, plan.weeks.length) * plan.perWeek + (finished ? 0 : done)) / (plan.weeks.length * plan.perWeek)) * 100)

  return (
    <section className="card space-y-2 p-3">
      <div className="flex items-center gap-2">
        <Footprints size={18} className="text-accent" />
        <h2 className="flex-1 font-semibold">{plan.name}</h2>
        <span className="text-xs text-zinc-400">{finished ? 'kész!' : `${wi + 1}/${plan.weeks.length}. hét`}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></div>
      {finished ? (
        <p className="text-sm text-zinc-300">Végigcsináltad a tervet. Szép munka! A Tervek → Programok alatt választhatsz újat.</p>
      ) : (
        <>
          <p className="text-xs text-zinc-400">Ez a hét: {week.focus} · {done}/{week.runs.length} futás megvan</p>
          {next ? (
            <div className={`rounded-xl border p-2.5 ${runDay ? 'border-accent/40 bg-accent/5' : 'border-line bg-panel-2'}`}>
              <div className="mb-0.5 flex items-center gap-2 text-xs">
                <span className={`rounded-full border px-1.5 text-[10px] ${KIND_STYLE[next.kind]}`}>{KIND_LABEL[next.kind]}</span>
                <span className="text-zinc-400">{runDay ? 'Ma futónap!' : ranToday ? 'A mai megvan, ez jön legközelebb' : 'Következő futás'}</span>
              </div>
              <p className="text-sm text-zinc-200">{next.text}</p>
              {runExercise && !ranToday && <button className={`${runDay ? 'btn' : 'btn-secondary'} mt-2 w-full py-2 text-sm`} onClick={() => start({ exercise: runExercise })}><Play size={16} /> Futás indítása</button>}
            </div>
          ) : (
            <p className="flex items-center gap-1.5 text-sm text-accent"><Check size={16} /> Ezen a héten minden futás megvan. Jöhet a pihenés!</p>
          )}
          <button className="text-xs text-zinc-500" onClick={() => setShow(!show)}>{show ? 'Kevesebb' : 'A hét összes futása'}</button>
          {show && (
            <ol className="space-y-1.5 text-sm">
              {week.runs.map((x, k) => (
                <li key={k} className={`flex gap-2 ${k < done ? 'text-zinc-500' : 'text-zinc-300'}`}>
                  {k < done ? <Check size={14} className="mt-0.5 shrink-0 text-accent" /> : <span className="w-3.5 shrink-0 text-center text-xs text-zinc-600">{k + 1}</span>}
                  <span>{x.text}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  )
}
