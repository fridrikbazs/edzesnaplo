import { confirmDialog } from '../components/Dialogs'
import {
  BookOpen, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, CircleCheck, ClipboardList, Copy, Dumbbell, List, Pencil, Play, Plus, Sparkles, Trash2, X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ReviewCard from '../components/ReviewCard'
import { activatePlan, fetchFinishedSessions, fetchPlans, fetchSessionsBetween, fetchTemplates, type PlanFull, type TemplateFull } from '../lib/api'
import { todayWeekday, WEEKDAYS, WEEKDAYS_SHORT } from '../lib/planner'
import { planStats, reviewPlan, weeklyTarget } from '../lib/review'
import { useStartWorkout } from '../lib/start'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'
import type { SessionFull } from '../lib/types'
import { startOfWeek } from './Feed'
import Exercises from './Exercises'
import Templates from './Templates'
import Programs from '../components/Programs'
import { PageHead, Segmented } from '../components/PageHead'

const TABS = [
  { id: 'week', label: 'Heti terv', icon: CalendarDays },
  { id: 'templates', label: 'Sablonok', icon: ClipboardList },
  { id: 'exercises', label: 'Gyakorlatok', icon: Dumbbell },
  { id: 'programs', label: 'Programok', icon: BookOpen },
] as const

const SUB: Record<(typeof TABS)[number]['id'], string> = {
  week: 'A heti beosztásod: melyik nap mit edzel.',
  templates: 'Mentett edzéseid, egy bökéssel indíthatók.',
  exercises: 'Az összes gyakorlat ábrával és technikai tippekkel.',
  programs: 'Kész programok: átvételkor sablon és heti terv lesz belőlük.',
}

/** Tervek: heti terv, sablonok és gyakorlatkönyvtár egy helyen. */
export default function Plans() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'week'
  return (
    <>
      <PageHead icon={ClipboardList} title="Tervek" eyebrow="Tervezés" sub={SUB[tab]} />
      <div className="p-3 pb-0"><Segmented tabs={TABS as unknown as { id: string; label: string; icon: typeof CalendarDays }[]} value={tab} onChange={(id) => setParams(id === 'week' ? {} : { tab: id }, { replace: true })} /></div>
      {tab === 'week' && <WeekPlan />}
      {tab === 'templates' && <Templates />}
      {tab === 'exercises' && <Exercises />}
      {tab === 'programs' && <Programs />}
    </>
  )
}

const VIEW_KEY = 'edzesnaplo.planView'

function WeekPlan() {
  const { me, exerciseById } = useApp()
  const nav = useNavigate()
  const start = useStartWorkout()
  const [params, setParams] = useSearchParams()
  const [plans, setPlans] = useState<PlanFull[] | null | undefined>(undefined)
  const [templates, setTemplates] = useState<TemplateFull[]>([])
  const [sessions, setSessions] = useState<SessionFull[]>([])
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [view, setView] = useState<'week' | 'calendar'>(() => (localStorage.getItem(VIEW_KEY) === 'calendar' ? 'calendar' : 'week'))
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [p, t] = await Promise.all([fetchPlans(me!.id), fetchTemplates().catch(() => [])])
    setPlans(p ?? null)
    setTemplates(t)
  }, [me])

  useEffect(() => {
    void load()
    fetchFinishedSessions({ memberId: me!.id, limit: 120 }).then(setSessions).catch(() => {})
  }, [load, me])

  const plan = plans?.find((p) => p.id === params.get('plan')) ?? plans?.[0] ?? null
  const select = (id: string) => setParams({ plan: id }, { replace: true })
  const switchView = (v: 'week' | 'calendar') => { setView(v); localStorage.setItem(VIEW_KEY, v) }

  async function run(fn: () => Promise<void>) {
    try { await fn(); setErr(null) } catch (e) {
      const msg = (e as Error).message
      setErr(msg.includes('plans') || msg.includes('schema cache') ? 'A heti tervhez először le kell futtatni a 004-es SQL frissítést a Supabase-ben.' : msg)
    }
  }

  const createEmpty = () => run(async () => {
    const hasActive = plans?.some((p) => p.active)
    const p = must<{ id: string }>(await db().from('plans').insert({ member_id: me!.id, name: `Heti terv ${(plans?.length ?? 0) + 1}`, active: !hasActive }).select('id').single())
    await load()
    select(p.id)
    setAdding(false)
    setEditing(true)
  })

  const duplicate = () => run(async () => {
    const p = must<{ id: string }>(await db().from('plans').insert({ member_id: me!.id, name: `${plan!.name} (másolat)`, active: false }).select('id').single())
    if (plan!.plan_days.length)
      must(await db().from('plan_days').insert(plan!.plan_days.map(({ template_id, weekday, position, start_time }) => ({ plan_id: p.id, template_id, weekday, position, ...(start_time ? { start_time } : {}) }))))
    await load()
    select(p.id)
    setAdding(false)
    setEditing(true)
  })

  const activate = () => run(async () => {
    await activatePlan(me!.id, plan!.id)
    await load()
  })

  const rename = (name: string) => run(async () => {
    const n = name.trim() || 'Heti terv'
    if (n === plan!.name) return
    must(await db().from('plans').update({ name: n }).eq('id', plan!.id))
    await load()
  })

  const assign = (weekday: number, templateId: string) => run(async () => {
    const existing = plan!.plan_days.filter((d) => d.weekday === weekday)
    if (existing.length) must(await db().from('plan_days').delete().in('id', existing.map((d) => d.id)))
    const keep = existing[0]?.start_time
    if (templateId) must(await db().from('plan_days').insert({ plan_id: plan!.id, template_id: templateId, weekday, position: 0, ...(keep ? { start_time: keep } : {}) }))
    await load()
  })

  const setTime = (weekday: number, time: string) => run(async () => {
    const day = plan!.plan_days.find((d) => d.weekday === weekday)
    if (!day) return
    const { error } = await db().from('plan_days').update({ start_time: time || null }).eq('id', day.id)
    if (error) throw new Error(/start_time|schema cache/.test(error.message) ? 'Az időponthoz először le kell futtatni a 007-es SQL frissítést a Supabase-ben.' : error.message)
    await load()
  })

  const removePlan = () => run(async () => {
    if (!(await confirmDialog(`Törlöd ezt a tervet (${plan!.name})?`, { body: 'A sablonok és az edzéseid megmaradnak.', ok: 'Törlés', danger: true }))) return
    must(await db().from('plans').delete().eq('id', plan!.id))
    // ha az aktívat töröltük, a legutóbbi másik lesz az aktív
    const rest = plans!.filter((p) => p.id !== plan!.id)
    if (plan!.active && rest.length) await activatePlan(me!.id, rest[rest.length - 1].id)
    setParams({}, { replace: true })
    setEditing(false)
    await load()
  })

  const mine = templates.filter((t) => t.member_id === me!.id)
  const days: { weekday: number; template: TemplateFull | undefined }[] = useMemo(() => WEEKDAYS.map((_, i) => ({
    weekday: i + 1,
    template: templates.find((t) => t.id === plan?.plan_days.find((d) => d.weekday === i + 1)?.template_id),
  })), [plan, templates])
  const review = useMemo(() => reviewPlan(days, exerciseById, sessions), [days, exerciseById, sessions])
  const stats = useMemo(() => planStats(days, exerciseById), [days, exerciseById])

  if (plans === undefined) return <p className="p-6 text-zinc-500">Betöltés…</p>

  const newPlanCard = (
    <div className="card space-y-2">
      <div className="flex items-center justify-between">
        <div className="font-semibold">Új heti terv</div>
        {plans && plans.length > 0 && <button className="icon-btn" onClick={() => setAdding(false)} aria-label="Bezárás"><X size={18} /></button>}
      </div>
      {plans && plans.length > 0 && <p className="text-xs text-zinc-500">Az aktív terved nem változik, amíg az újat aktívvá nem teszed.</p>}
      <Link to="/plan/new" className="btn w-full"><Sparkles size={18} /> Összeállítás ajánlással</Link>
      <button className="btn-secondary w-full" onClick={createEmpty}>Üres terv, saját sablonokból</button>
      {plan && <button className="btn-secondary w-full" onClick={duplicate}><Copy size={16} /> Másolat a(z) „{plan.name}” tervről</button>}
    </div>
  )

  if (!plan)
    return (
      <div className="space-y-3 p-3">
        <div className="card space-y-3">
          <div className="flex items-center gap-2 text-lg font-semibold"><CalendarDays size={20} className="text-accent" /> Heti edzésterv</div>
          <p className="text-sm text-zinc-400">
            Add meg, hány napot edzenél egy héten és mire szeretnél fókuszálni, és összeállítunk egy kiegyensúlyozott tervet
            (felosztás, gyakorlatok, sorozatok). Utána bármit átírhatsz benne. A főoldalon mindig látod a mai edzést.
          </p>
          <Link to="/plan/new" className="btn w-full"><Sparkles size={18} /> Terv összeállítása ajánlással</Link>
          <button className="btn-secondary w-full" onClick={createEmpty}>Saját sablonjaimból rakom össze</button>
        </div>
        {err && <p className="text-red-400">{err}</p>}
      </div>
    )

  const today = todayWeekday()
  const weekStart = startOfWeek().getTime()
  const doneIds = new Set(sessions.filter((s) => Date.parse(s.started_at) >= weekStart).map((s) => s.template_id))
  const timeOf = (wd: number) => plan.plan_days.find((d) => d.weekday === wd)?.start_time?.slice(0, 5) ?? ''

  return (
    <div className="space-y-3 p-3">
      {/* tervek közti váltás */}
      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
        {plans!.map((p) => (
          <button key={p.id} className={`${p.id === plan.id ? 'chip-on' : 'chip'} flex max-w-[12rem] items-center gap-1.5`} onClick={() => { select(p.id); setEditing(false) }}>
            {p.active && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="aktív" />}
            <span className="truncate">{p.name}</span>
          </button>
        ))}
        <button className={`${adding ? 'chip-on' : 'chip'} flex items-center gap-1`} onClick={() => setAdding(!adding)}><Plus size={14} /> Új</button>
      </div>

      {adding && newPlanCard}

      <div className="flex items-center gap-2">
        {editing ? (
          <input className="min-w-0 flex-1 font-semibold" defaultValue={plan.name} key={plan.id} onBlur={(e) => rename(e.target.value)} aria-label="Terv neve" />
        ) : (
          <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{plan.name}</h2>
        )}
        {plan.active
          ? <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-medium text-accent">Aktív</span>
          : <button className="btn-secondary shrink-0 px-3 py-1.5 text-sm" onClick={activate}><CircleCheck size={15} /> Legyen aktív</button>}
      </div>
      {!plan.active && <p className="-mt-1 text-xs text-zinc-500">Ez egy félretett terv: nem jelenik meg a főoldalon, és nem jön róla értesítés, amíg aktívvá nem teszed.</p>}

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-panel-2 p-1">
        {(['week', 'calendar'] as const).map((v) => (
          <button key={v} className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-sm ${view === v ? 'bg-panel text-zinc-100 shadow' : 'text-zinc-500'}`} onClick={() => switchView(v)}>
            {v === 'week' ? <><List size={15} /> Hét</> : <><CalendarRange size={15} /> Naptár</>}
          </button>
        ))}
      </div>

      {view === 'calendar' ? (
        <PlanCalendar plan={plan} templates={templates} />
      ) : (
        <div className="card divide-y divide-line p-0">
          {WEEKDAYS.map((name, i) => {
            const wd = i + 1
            const t = days[i].template
            const done = plan.active && t && doneIds.has(t.id)
            return (
              <div key={wd} className={`flex items-center gap-3 px-4 py-3 ${wd === today ? 'bg-accent/5' : ''}`}>
                <div className="w-20 shrink-0">
                  <div className={`text-sm font-semibold ${wd === today ? 'text-accent' : ''}`}>{name}</div>
                  {wd === today && <div className="text-[11px] text-accent/80">ma</div>}
                </div>
                {editing ? (
                  <>
                    <select className="min-w-0 flex-1" value={t?.id ?? ''} onChange={(e) => assign(wd, e.target.value)} aria-label={`${name} edzése`}>
                      <option value="">Pihenőnap</option>
                      {mine.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select>
                    {t && <input type="time" className="w-28 shrink-0 px-2" defaultValue={timeOf(wd)} key={timeOf(wd)} onBlur={(e) => e.target.value !== timeOf(wd) && setTime(wd, e.target.value)} aria-label={`${name} kezdés`} />}
                  </>
                ) : t ? (
                  <>
                    <Link to={`/templates/${t.id}`} className="min-w-0 flex-1">
                      <div className="truncate font-medium">{t.name}</div>
                      <div className="text-xs text-zinc-500">{timeOf(wd) && <span className="text-zinc-300">{timeOf(wd)} · </span>}{t.template_exercises.length} gyakorlat · {t.template_exercises.reduce((a, te) => a + te.target_sets, 0)} sorozat</div>
                    </Link>
                    {done
                      ? <CircleCheck size={22} className="shrink-0 text-accent" aria-label="A héten megvolt" />
                      : <button className="icon-btn text-accent" onClick={() => start({ template: t })} aria-label={`${t.name} indítása`}><Play size={20} /></button>}
                  </>
                ) : (
                  <div className="flex-1 text-sm text-zinc-600">Pihenőnap</div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {review && (
        <ReviewCard review={review} title="A terv értékelése">
          {stats.perMuscle.size > 0 && (
            <div className="space-y-1.5">
              <div className="label">Heti sorozatok izomcsoportonként</div>
              <div className="flex flex-wrap gap-1.5">
                {[...stats.perMuscle.entries()].sort((a, b) => b[1] - a[1]).map(([m, n]) => (
                  <span key={m} className={`chip text-xs ${n < weeklyTarget(m).min ? 'border-amber-400/40 text-amber-300' : n > weeklyTarget(m).max + 4 ? 'border-red-400/40 text-red-300' : ''}`}>{m}: {n}</span>
                ))}
              </div>
            </div>
          )}
        </ReviewCard>
      )}

      {err && <p className="text-red-400">{err}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button className={editing ? 'btn' : 'btn-secondary'} onClick={() => setEditing(!editing)}><Pencil size={16} /> {editing ? 'Kész' : 'Módosítás'}</button>
        <button className="btn-secondary" onClick={() => nav('/plan/new')}><Sparkles size={16} /> Ajánlott terv</button>
      </div>
      {editing && <p className="text-xs text-zinc-500">A kezdési időpont nem kötelező. Ha megadod, az aktív terv edzésnapján reggel 7-kor és kezdés előtt 1 órával értesítést kapsz (ha be vannak kapcsolva az értesítések).</p>}
      {editing && mine.length === 0 && <p className="text-sm text-zinc-500">Még nincs sablonod. A Sablonok fülön készíthetsz, vagy kérj ajánlott tervet.</p>}
      {editing && (
        <div className="flex gap-2">
          <button className="btn-ghost flex-1" onClick={duplicate}><Copy size={16} /> Másolat</button>
          <button className="btn-danger flex-1" onClick={removePlan}><Trash2 size={16} /> Terv törlése</button>
        </div>
      )}
    </div>
  )
}

const ymd = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

/** Havi naptár: elvégzett edzések, a terv szerinti következő edzések és a kimaradtak. */
function PlanCalendar({ plan, templates }: { plan: PlanFull; templates: TemplateFull[] }) {
  const { me } = useApp()
  const start = useStartWorkout()
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [done, setDone] = useState<Awaited<ReturnType<typeof fetchSessionsBetween>> | null>(null)
  const [picked, setPicked] = useState(() => new Date())

  useEffect(() => {
    const to = new Date(month.getFullYear(), month.getMonth() + 1, 1)
    setDone(null)
    fetchSessionsBetween(me!.id, month, to).then(setDone).catch(() => setDone([]))
  }, [month, me])

  const todayD = new Date(); todayD.setHours(0, 0, 0, 0)
  const planStart = new Date(plan.created_at); planStart.setHours(0, 0, 0, 0)
  const byDay = new Map<string, NonNullable<typeof done>>()
  for (const s of done ?? []) { const k = ymd(new Date(s.started_at)); byDay.set(k, [...(byDay.get(k) ?? []), s]) }
  const plannedOn = (d: Date) => {
    const pd = plan.plan_days.find((x) => x.weekday === todayWeekday(d))
    return pd ? templates.find((t) => t.id === pd.template_id) : undefined
  }

  const offset = (month.getDay() + 6) % 7
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((offset + daysIn) / 7) * 7 }, (_, i) => {
    const n = i - offset + 1
    return n >= 1 && n <= daysIn ? new Date(month.getFullYear(), month.getMonth(), n) : null
  })
  const shift = (k: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + k, 1))

  const pickedDone = byDay.get(ymd(picked)) ?? []
  const pickedPlan = plannedOn(picked)
  const pickedIsToday = ymd(picked) === ymd(todayD)
  const pickedPast = picked < todayD

  return (
    <div className="space-y-2">
      <div className="card p-3">
        <div className="mb-2 flex items-center justify-between">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Előző hónap"><ChevronLeft size={18} /></button>
          <div className="text-sm font-semibold capitalize">{month.toLocaleDateString('hu-HU', { year: 'numeric', month: 'long' })}</div>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Következő hónap"><ChevronRight size={18} /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS_SHORT.map((d) => <div key={d} className="pb-1 text-[11px] text-zinc-500">{d}</div>)}
          {cells.map((d, i) => {
            if (!d) return <div key={i} />
            const k = ymd(d)
            const has = byDay.has(k)
            const planned = !!plannedOn(d)
            const future = d >= todayD
            const missed = !has && planned && !future && plan.active && d >= planStart
            const isToday = k === ymd(todayD)
            const sel = k === ymd(picked)
            return (
              <button key={i} onClick={() => setPicked(d)} aria-label={d.toLocaleDateString('hu-HU')}
                className={`flex aspect-square flex-col items-center justify-center rounded-lg text-sm ${sel ? 'bg-white/10' : ''} ${isToday ? 'font-bold text-accent' : future ? 'text-zinc-200' : 'text-zinc-400'}`}>
                {d.getDate()}
                <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${has ? 'bg-accent' : planned && future ? 'border border-accent/70' : missed ? 'bg-zinc-700' : ''}`} />
              </button>
            )
          })}
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-zinc-500">
          <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-accent" /> elvégezve</span>
          <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full border border-accent/70" /> tervezett</span>
          {plan.active && <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-zinc-700" /> kimaradt</span>}
        </div>
      </div>

      <div className="card space-y-2 p-3">
        <div className="text-sm font-semibold capitalize">{picked.toLocaleDateString('hu-HU', { month: 'long', day: 'numeric', weekday: 'long' })}</div>
        {pickedDone.map((s) => (
          <Link key={s.id} to={`/session/${s.id}`} className="flex items-center gap-2 text-sm active:opacity-70">
            <CircleCheck size={16} className="text-accent" /> <span className="flex-1">{s.name}</span>
            <span className="text-xs text-zinc-500">{new Date(s.started_at).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })}</span>
          </Link>
        ))}
        {pickedPlan && !pickedDone.length && (
          <div className="flex items-center gap-2 text-sm">
            <span className="flex-1 text-zinc-300">{pickedPast ? 'Tervezett volt: ' : 'Tervezett: '}<Link to={`/templates/${pickedPlan.id}`} className="font-medium text-zinc-100">{pickedPlan.name}</Link></span>
            {pickedIsToday && <button className="btn px-3 py-1.5 text-sm" onClick={() => start({ template: pickedPlan })}><Play size={15} /> Indítás</button>}
          </div>
        )}
        {!pickedPlan && !pickedDone.length && <p className="text-sm text-zinc-500">Pihenőnap</p>}
        {done && <p className="border-t border-line pt-2 text-xs text-zinc-500">Ebben a hónapban {done.length} edzés.</p>}
      </div>
    </div>
  )
}
