import { CalendarDays, CircleCheck, ClipboardList, Dumbbell, Pencil, Play, Sparkles, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import { fetchFinishedSessions, fetchPlan, fetchTemplates, type PlanFull, type TemplateFull } from '../lib/api'
import { todayWeekday, WEEKDAYS } from '../lib/planner'
import { useStartWorkout } from '../lib/start'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'
import { startOfWeek } from './Feed'
import Exercises from './Exercises'
import Templates from './Templates'

const TABS = [
  { id: 'week', label: 'Heti terv', icon: CalendarDays },
  { id: 'templates', label: 'Sablonok', icon: ClipboardList },
  { id: 'exercises', label: 'Gyakorlatok', icon: Dumbbell },
] as const

/** Tervek: heti terv, sablonok és gyakorlatkönyvtár egy helyen. */
export default function Plans() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'week'
  return (
    <>
      <Header title="Tervek" />
      <div className="grid grid-cols-3 gap-1 p-3 pb-0">
        {TABS.map((t) => (
          <button key={t.id} className={`${tab === t.id ? 'chip-on' : 'chip'} flex items-center justify-center gap-1.5 py-2`} onClick={() => setParams(t.id === 'week' ? {} : { tab: t.id }, { replace: true })}>
            <t.icon size={15} strokeWidth={1.75} /> {t.label}
          </button>
        ))}
      </div>
      {tab === 'week' && <WeekPlan />}
      {tab === 'templates' && <Templates />}
      {tab === 'exercises' && <Exercises />}
    </>
  )
}

const MUSCLE_TARGET = { min: 10, max: 20 }
/** A „láb” több izomcsoportot fed le (comb elöl-hátul, farizom, vádli), ezért ott nagyobb a tartomány. */
const targetFor = (m: string) => (m === 'láb' ? { min: 20, max: 45 } : MUSCLE_TARGET)

function WeekPlan() {
  const { me, exerciseById } = useApp()
  const nav = useNavigate()
  const start = useStartWorkout()
  const [plan, setPlan] = useState<PlanFull | null | undefined>(undefined)
  const [templates, setTemplates] = useState<TemplateFull[]>([])
  const [doneIds, setDoneIds] = useState<Set<string | null>>(new Set())
  const [editing, setEditing] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [p, t] = await Promise.all([fetchPlan(me!.id), fetchTemplates().catch(() => [])])
    setPlan(p)
    setTemplates(t)
  }, [me])

  useEffect(() => {
    void load()
    const weekStart = startOfWeek().getTime()
    fetchFinishedSessions({ memberId: me!.id, limit: 15 })
      .then((l) => setDoneIds(new Set(l.filter((s) => Date.parse(s.started_at) >= weekStart).map((s) => s.template_id))))
      .catch(() => {})
  }, [load, me])

  async function run(fn: () => Promise<void>) {
    try { await fn(); setErr(null) } catch (e) {
      const msg = (e as Error).message
      setErr(msg.includes('plans') || msg.includes('schema cache') ? 'A heti tervhez először le kell futtatni a 004-es SQL frissítést a Supabase-ben.' : msg)
    }
  }

  const createEmpty = () => run(async () => {
    must(await db().from('plans').update({ active: false }).eq('member_id', me!.id))
    must(await db().from('plans').insert({ member_id: me!.id, name: 'Heti terv' }))
    await load()
    setEditing(true)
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
    if (!confirm('Törlöd a heti tervet? A sablonok megmaradnak.')) return
    must(await db().from('plans').delete().eq('id', plan!.id))
    await load()
  })

  if (plan === undefined) return <p className="p-6 text-zinc-500">Betöltés…</p>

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
  const mine = templates.filter((t) => t.member_id === me!.id)
  const byDay = new Map(plan.plan_days.filter((d) => d.weekday).map((d) => [d.weekday!, templates.find((t) => t.id === d.template_id)]))
  const timeOf = (wd: number) => plan.plan_days.find((d) => d.weekday === wd)?.start_time?.slice(0, 5) ?? ''

  // heti munkasorozatok izomcsoportonként, a sablonok alapján
  const perMuscle = new Map<string, number>()
  for (const t of byDay.values())
    for (const te of t?.template_exercises ?? []) {
      const m = exerciseById(te.exercise_id)?.muscle
      if (m && m !== 'kardió' && m !== 'egyéb') perMuscle.set(m, (perMuscle.get(m) ?? 0) + te.target_sets)
    }

  return (
    <div className="space-y-3 p-3">
      <div className="card divide-y divide-line p-0">
        {WEEKDAYS.map((name, i) => {
          const wd = i + 1
          const t = byDay.get(wd)
          const done = t && doneIds.has(t.id)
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
                    <div className="text-xs text-zinc-500">{timeOf(wd) && <span className="text-zinc-300">{timeOf(wd)} · </span>}{t.template_exercises.length} gyakorlat</div>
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

      {perMuscle.size > 0 && (
        <div className="card space-y-2">
          <div className="label">Heti sorozatok izomcsoportonként</div>
          <div className="flex flex-wrap gap-2">
            {[...perMuscle.entries()].sort((a, b) => b[1] - a[1]).map(([m, n]) => (
              <span key={m} className={`chip ${n < targetFor(m).min ? 'border-amber-400/40 text-amber-300' : n > targetFor(m).max + 4 ? 'border-red-400/40 text-red-300' : ''}`}>{m}: {n}</span>
            ))}
          </div>
          <p className="text-xs text-zinc-500">Izomépítéshez izomcsoportonként heti {MUSCLE_TARGET.min}–{MUSCLE_TARGET.max} munkasorozat az általános ajánlás (a lábnál, mert több izom, 20–45). Sárga: kevés, piros: sok.</p>
        </div>
      )}

      {err && <p className="text-red-400">{err}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button className={editing ? 'btn' : 'btn-secondary'} onClick={() => setEditing(!editing)}><Pencil size={16} /> {editing ? 'Kész' : 'Napok módosítása'}</button>
        <button className="btn-secondary" onClick={() => nav('/plan/new')}><Sparkles size={16} /> Új terv</button>
      </div>
      {editing && <p className="text-xs text-zinc-500">A kezdési időpont nem kötelező. Ha megadod, az edzés napján reggel 7-kor és kezdés előtt 1 órával értesítést kapsz (ha be vannak kapcsolva az értesítések).</p>}
      {editing && mine.length === 0 && <p className="text-sm text-zinc-500">Még nincs sablonod. A Sablonok fülön készíthetsz, vagy kérj ajánlott tervet.</p>}
      <button className="btn-danger w-full" onClick={removePlan}><Trash2 size={16} /> Heti terv törlése</button>
    </div>
  )
}
