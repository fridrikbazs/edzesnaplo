import { Check, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import { fetchFinishedSessions, fetchPlans } from '../lib/api'
import {
  DAY_LABEL, defaultWeekdays, DURATIONS, EQUIPMENT, FOCUS_LABEL, generatePlan, GOALS, SPLITS, splitOptions,
  WEEKDAYS, WEEKDAYS_SHORT, type FocusGroup, type Goal, type SplitId,
} from '../lib/planner'
import { areaLabel, injuriesOf, injuryHits } from '../lib/injuries'
import { analyzeMember, profileComplete, type MuscleId } from '../lib/strength'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'
import { newId } from '../lib/workout'

const MUSCLE_TO_FOCUS: Record<MuscleId, FocusGroup> = {
  chest: 'chest', shoulders: 'shoulders', back: 'back', biceps: 'arms', triceps: 'arms', abs: 'core',
  quads: 'legs', hamstrings: 'legs', calves: 'legs', glutes: 'glutes',
}

const WIZARD_KEY = 'edzesnaplo.planWizard'
type WizardState = { weekdays: number[]; split: SplitId | null; focus: FocusGroup[]; equipment: string[]; perDay: number; goal: Goal }

/** Heti terv összeállítása néhány kérdés alapján. */
export default function PlanWizard() {
  const { me, exercises, exerciseById } = useApp()
  const nav = useNavigate()
  // a legutóbbi beállításokból indulunk, így kilépés után sem kell újra mindent bekattintani
  const saved = useMemo(() => { try { return JSON.parse(localStorage.getItem(WIZARD_KEY) ?? 'null') as Partial<WizardState> | null } catch { return null } }, [])
  const [weekdays, setWeekdays] = useState<number[]>(saved?.weekdays ?? defaultWeekdays(3))
  const [split, setSplit] = useState<SplitId | null>(saved?.split ?? null)
  const [focus, setFocus] = useState<FocusGroup[]>(saved?.focus ?? [])
  const [suggested, setSuggested] = useState<FocusGroup[]>([])
  const [equipment, setEquipment] = useState<string[]>(saved?.equipment ?? [...EQUIPMENT])
  const [perDay, setPerDay] = useState(saved?.perDay ?? 5)
  const [goal, setGoal] = useState<Goal>(saved?.goal ?? 'hypertrophy')
  useEffect(() => {
    localStorage.setItem(WIZARD_KEY, JSON.stringify({ weekdays, split, focus, equipment, perDay, goal } satisfies WizardState))
  }, [weekdays, split, focus, equipment, perDay, goal])
  const [busy, setBusy] = useState(false)
  const [hasActive, setHasActive] = useState(false)
  const [makeActive, setMakeActive] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  // ha már van aktív terv, az újat alapból félretett tervként mentjük
  useEffect(() => {
    fetchPlans(me!.id).then((ps) => {
      const a = Boolean(ps?.some((p) => p.active))
      setHasActive(a)
      setMakeActive(!a)
    })
  }, [me])

  // javaslat az izomtérkép alapján: a leggyengébb részek
  useEffect(() => {
    if (!profileComplete(me!)) return
    fetchFinishedSessions({ memberId: me!.id, limit: 1000 }).then((sessions) => {
      const res = Object.values(analyzeMember(me!, sessions, exerciseById)).filter((r) => r.score != null)
      if (res.length < 3) return
      const weakest = res.sort((a, b) => a.score! - b.score!).map((r) => MUSCLE_TO_FOCUS[r.muscle])
      setSuggested([...new Set(weakest)].slice(0, 2))
    }).catch(() => {})
  }, [me, exerciseById])

  const options = splitOptions(weekdays.length || 1)
  const activeSplit = split && options.includes(split) ? split : options[0]

  const injuries = useMemo(() => injuriesOf(me), [me])
  const plan = useMemo(() => weekdays.length ? generatePlan({
    weekdays, split: activeSplit, focus, equipment, exercisesPerDay: perDay, goal,
    // erős fájdalomnál teljesen, enyhénél csak a fő izomként terhelő gyakorlatokat kerüljük
    avoid: injuries.length ? (e) => injuryHits(e, injuries).length > 0 : undefined,
  }, exercises) : [], [weekdays, activeSplit, focus, equipment, perDay, goal, exercises, injuries])

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  async function save() {
    setBusy(true)
    setErr(null)
    const tpls = plan.map(() => ({ id: newId() }))
    const planId = newId()
    try {
      must(await db().from('templates').insert(plan.map((d, i) => ({ id: tpls[i].id, member_id: me!.id, name: d.name, notes: DAY_LABEL[d.type] }))))
      must(await db().from('template_exercises').insert(plan.flatMap((d, i) => d.exercises.map((x, k) => ({
        template_id: tpls[i].id, exercise_id: x.exercise.id, position: k, target_sets: x.sets, target_reps: x.reps,
      })))))
      const active = makeActive || !hasActive
      if (active) must(await db().from('plans').update({ active: false }).eq('member_id', me!.id))
      const p = must<{ id: string }>(await db().from('plans').insert({ id: planId, member_id: me!.id, name: `${SPLITS[activeSplit].label} – heti ${plan.length} nap`, active }).select('id').single())
      must(await db().from('plan_days').insert(plan.map((d, i) => ({ plan_id: p.id, template_id: tpls[i].id, weekday: d.weekday, position: i }))))
      nav(`/plan?plan=${p.id}`, { replace: true })
    } catch (e) {
      // félbeszakadt mentés: ne maradjanak félkész sablonok / terv
      await db().from('plans').delete().eq('id', planId)
      await db().from('templates').delete().in('id', tpls.map((t) => t.id))
      const msg = (e as Error).message
      setErr(msg.includes('plan') ? 'A heti tervhez először le kell futtatni a 004-es SQL frissítést a Supabase-ben.' : msg)
      setBusy(false)
    }
  }

  return (
    <>
      <Header back title="Heti terv összeállítása" />
      <div className="space-y-5 p-3 pb-10">
        <Step n={1} title="Melyik napokon edzel?" hint={`${weekdays.length} nap / hét`}>
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS_SHORT.map((d, i) => (
              <button key={d} className={`${weekdays.includes(i + 1) ? 'chip-on' : 'chip'} px-0 py-2 text-center`} aria-label={WEEKDAYS[i]} aria-pressed={weekdays.includes(i + 1)}
                onClick={() => setWeekdays(weekdays.includes(i + 1) ? weekdays.filter((x) => x !== i + 1) : weekdays.length >= 6 ? weekdays : [...weekdays, i + 1])}>
                {d}
              </button>
            ))}
          </div>
          {weekdays.length >= 6 && <p className="text-xs text-zinc-500">Legalább egy pihenőnap kell a regenerálódáshoz.</p>}
        </Step>

        {weekdays.length > 0 && (
          <Step n={2} title="Felosztás">
            <div className="space-y-2">
              {options.map((o, i) => (
                <button key={o} className={`w-full rounded-2xl border p-3 text-left ${activeSplit === o ? 'border-accent/60 bg-accent/10' : 'border-line bg-panel'}`} onClick={() => setSplit(o)}>
                  <div className="flex items-center gap-2 font-semibold">
                    {SPLITS[o].label}
                    {i === 0 && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">ajánlott</span>}
                  </div>
                  <div className="text-sm text-zinc-400">{SPLITS[o].why}</div>
                </button>
              ))}
            </div>
          </Step>
        )}

        <Step n={3} title="Mire fókuszálnál?" hint="Nem kötelező. A kiválasztott részek plusz gyakorlatot és sorozatot kapnak.">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(FOCUS_LABEL) as FocusGroup[]).map((f) => (
              <button key={f} className={focus.includes(f) ? 'chip-on' : 'chip'} onClick={() => setFocus(toggle(focus, f))}>
                {FOCUS_LABEL[f]}{suggested.includes(f) && ' ·  javasolt'}
              </button>
            ))}
          </div>
          {suggested.length > 0 && (
            <p className="text-xs text-zinc-500">Javaslat az izomtérképed alapján (itt vagy a leggyengébb): {suggested.map((f) => FOCUS_LABEL[f]).join(', ')}.</p>
          )}
        </Step>

        <Step n={4} title="Mi a célod?">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(GOALS) as Goal[]).map((g) => (
              <button key={g} className={goal === g ? 'chip-on' : 'chip'} onClick={() => setGoal(g)}>{GOALS[g].label}</button>
            ))}
          </div>
        </Step>

        <Step n={5} title="Mennyi időd van egy edzésre?">
          <div className="flex flex-wrap gap-2">
            {DURATIONS.map((d) => (
              <button key={d.min} className={perDay === d.exercises ? 'chip-on' : 'chip'} onClick={() => setPerDay(d.exercises)}>~{d.min} perc</button>
            ))}
          </div>
        </Step>

        <Step n={6} title="Milyen eszközök vannak?">
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT.map((e) => (
              <button key={e} className={equipment.includes(e) ? 'chip-on' : 'chip'} onClick={() => setEquipment(toggle(equipment, e))}>{e}</button>
            ))}
          </div>
        </Step>

        {plan.length > 0 && (
          <section className="space-y-2">
            <h2 className="flex items-center gap-2 font-semibold"><Sparkles size={18} className="text-accent" /> A javasolt heti terv</h2>
            {injuries.length > 0 && (
              <p className="rounded-xl border border-amber-400/30 bg-amber-400/5 px-3 py-2 text-xs text-amber-200">
                Kikerülve a jelölt fájdalom miatt: {injuries.map((i) => `${areaLabel(i.area).toLowerCase()} (${i.level})`).join(', ')}. A Profilban módosíthatod.
              </p>
            )}
            {plan.map((d) => (
              <div key={d.weekday} className="card space-y-1.5 p-3">
                <div className="flex items-baseline justify-between">
                  <span className="font-semibold">{WEEKDAYS[d.weekday - 1]}: {d.name}</span>
                  <span className="text-xs text-zinc-500">{d.exercises.length} gyakorlat</span>
                </div>
                <ol className="space-y-0.5 text-sm text-zinc-300">
                  {d.exercises.map((x) => (
                    <li key={x.exercise.id} className="flex justify-between gap-2">
                      <span className="truncate">{x.exercise.name}</span>
                      <span className="shrink-0 text-zinc-500">{x.sets} × {x.reps ?? '–'}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
            <p className="text-xs text-zinc-500">Mentés után minden nap egy saját sablon lesz, amit szabadon szerkeszthetsz, és edzés közben is cserélhetsz gyakorlatot.</p>
            {hasActive && (
              <button type="button" role="switch" aria-checked={makeActive} className="card flex w-full items-center gap-3 p-3 text-left text-sm" onClick={() => setMakeActive(!makeActive)}>
                <span className="flex-1"><span className="block font-medium">Legyen ez az aktív terv</span><span className="text-xs text-zinc-500">Kikapcsolva a mostani terved marad aktív, ezt pedig később bármikor átkapcsolhatod a Tervek fülön.</span></span>
                <span className={`relative h-6 w-10 shrink-0 rounded-full transition ${makeActive ? 'bg-accent' : 'bg-zinc-700'}`}>
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-black transition-all ${makeActive ? 'left-[1.125rem]' : 'left-0.5'}`} />
                </span>
              </button>
            )}
            {err && <p className="text-red-400">{err}</p>}
            <button className="btn w-full" disabled={busy} onClick={save}><Check size={18} /> {hasActive && !makeActive ? 'Mentés félretett tervként' : 'Terv mentése'}</button>
          </section>
        )}
      </div>
    </>
  )
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-baseline gap-2 font-semibold">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs text-accent">{n}</span>
        {title}
        {hint && <span className="text-xs font-normal text-zinc-500">{hint}</span>}
      </h2>
      {children}
    </section>
  )
}
