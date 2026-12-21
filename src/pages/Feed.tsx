import { CalendarCheck, CircleCheck, CircleUserRound, Flame, Footprints, Heart, MessageCircle, Play, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BeerCard } from '../components/Beer'
import { DeloadCard } from '../components/Deload'
import { PageHead } from '../components/PageHead'
import { House } from 'lucide-react'
import { missingBasics } from '../lib/strength'
import { RunPlanCard } from '../components/Programs'
import WrappedBanner, { wrappedYear } from '../components/WrappedBanner'
import { InviteSheet, InvitesCard } from '../components/Invites'
import SessionCard, { sessionStats } from '../components/SessionCard'
import { fetchActivity, fetchFinishedSessions, fetchLiveSessions, fetchPlan, fetchSessionDates, fetchTemplates, type Activity, type PlanFull, type TemplateFull } from '../lib/api'
import { confirmDialog, toast } from '../components/Dialogs'
import { GoalBar, QuickRunSheet } from '../components/Running'
import { weekStreak } from '../lib/stats'
import { readCache, withCache } from '../lib/cache'
import { fmtDateTime, fmtKm } from '../lib/format'
import { hasPendingFor } from '../lib/outbox'
import { todayWeekday, WEEKDAYS } from '../lib/planner'
import { useSocial } from '../lib/social'
import { findActive, useStartWorkout } from '../lib/start'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'
import { allDrafts, discardLocal, finishStale, getDraft } from '../lib/workout'

export function startOfWeek(d = new Date()) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)) // hétfő
  return x
}

const SEEN_KEY = 'edzesnaplo.activitySeen'

export default function Feed() {
  const { me, members, exerciseById } = useApp()
  const missing = missingBasics(me!).length > 0
  const [sessions, setSessions] = useState<SessionFull[] | null>(null)
  const [active, setActive] = useState<{ id: string; name: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [invite, setInvite] = useState<InviteDraft | null>(null)
  const [invKey, setInvKey] = useState(0)
  const [dates, setDates] = useState<{ member_id: string; started_at: string }[]>(() => readCache('dates') ?? [])
  const [logging, setLogging] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    withCache('feed', () => fetchFinishedSessions({ limit: 40 }))
      .then((list) => {
        // a még fel nem töltött, de már befejezett saját edzések is látszódjanak
        const local = allDrafts().filter((d) => d.finished_at && !d.editing && !list.some((s) => s.id === d.id))
        setSessions([...local, ...list].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at)))
      })
      .catch((e) => setErr(e.message))
    findActive(me!.id).then(setActive)
    withCache('dates', fetchSessionDates).then(setDates).catch(() => {})
  }, [me, reload])

  const { get, toggle } = useSocial((sessions ?? []).slice(0, 20).map((s) => s.id), me!.id)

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
      <PageHead icon={House} title={`Szia, ${me!.name}!`} eyebrow={new Date().toLocaleDateString('hu-HU', { weekday: 'long', month: 'long', day: 'numeric' })}
        right={
          <Link to="/profile" className="icon-btn relative text-zinc-300" aria-label={missing ? 'Profil (hiányzó adatok)' : 'Profil'}>
            <CircleUserRound size={24} strokeWidth={1.5} />
            {missing && <span className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full bg-amber-400 text-[11px] font-black leading-none text-black ring-2 ring-black">!</span>}
          </Link>
        }
      />
      <div className="space-y-5 p-3">
        {active && <ActiveCard active={active} onChange={() => { setActive(null); setReload((k) => k + 1) }} />}

        {wrappedYear() && <WrappedBanner year={wrappedYear()!} />}

        <LiveCard />

        {!active && <TodayCard sessions={sessions ?? []} onInvite={setInvite} />}

        {me!.run_plan && <RunPlanCard />}

        <button className="card flex w-full items-center gap-3 py-3 text-left active:bg-white/5" onClick={() => setLogging(true)}>
          <Footprints size={20} className="shrink-0 text-accent" strokeWidth={1.75} />
          <span className="flex-1 text-sm"><span className="font-semibold">Futás rögzítése</span><span className="block text-zinc-500">Utólag, GPS nélkül: táv + idő</span></span>
        </button>
        {logging && <QuickRunSheet onClose={() => setLogging(false)} onSaved={() => setReload((k) => k + 1)} />}

        <InvitesCard refreshKey={invKey} onInvite={() => setInvite({})} />
        {invite && <InviteSheet {...invite} onClose={() => setInvite(null)} onSent={() => setInvKey((k) => k + 1)} />}

        <ActivityCard />

        <BeerCard />
        <DeloadCard />

        <section>
          <h2 className="label mb-2">Ezen a héten</h2>
          <div className="grid grid-cols-2 gap-2">
            {week.map(({ m, count, vol, km }) => {
              const streak = weekStreak([...dates, ...(sessions ?? [])], m.id)
              return (
              <div key={m.id} className="card space-y-1 p-3" style={{ borderLeft: `4px solid ${m.color}` }}>
                <div className="flex items-center gap-1 font-semibold">
                  <span className="flex-1 truncate">{m.name}</span>
                  {streak > 0 && <span className="flex items-center gap-0.5 text-xs font-medium text-amber-400" title={`${streak} hét egymás után`}><Flame size={14} />{streak}</span>}
                </div>
                <div className="text-2xl font-bold">{count} <span className="text-sm font-normal text-zinc-400">edzés</span></div>
                <div className="text-xs text-zinc-400">
                  {Math.round(vol).toLocaleString('hu-HU')} kg{km > 0 && ` · ${fmtKm(km)}`}
                </div>
                {Number(m.weekly_km_goal) > 0 && <GoalBar doneM={km} goalKm={Number(m.weekly_km_goal)} color={m.color} />}
              </div>
              )
            })}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="label">Legutóbbi edzések</h2>
          {err && <p className="text-red-400">{err}</p>}
          {!sessions && !err && <p className="text-zinc-500">Betöltés…</p>}
          {sessions?.length === 0 && <p className="text-zinc-500">Még nincs rögzített edzés. Kezdd el az elsőt a lenti zöld gombbal!</p>}
          {sessions?.slice(0, 20).map((s) => (
            <SessionCard key={s.id} s={s} social={get(s.id)} onLike={(liked) => toggle(s.id, liked, s, me!.name)} pending={hasPendingFor(s.id)} />
          ))}
        </section>
      </div>
    </>
  )
}

/** Folyamatban lévő saját edzés; ha órák óta nyitva maradt, rákérdez: lezárja vagy elveti. */
function ActiveCard({ active, onChange }: { active: { id: string; name: string }; onChange: () => void }) {
  const draft = getDraft(active.id)
  const started = draft ? Date.parse(draft.started_at) : null
  const mins = started ? Math.round((Date.now() - started) / 60000) : null
  const stale = mins != null && mins > 6 * 60
  if (!stale)
    return (
      <Link to={`/workout/${active.id}`} className="btn w-full">
        <Play size={18} strokeWidth={2} /> Folyamatban: {active.name}{mins != null && <span className="font-normal opacity-70"> · {mins < 60 ? `${mins} perce` : `${Math.floor(mins / 60)} órája`}</span>}
      </Link>
    )
  return (
    <section className="card space-y-3 border-amber-400/40">
      <div>
        <div className="font-semibold">Nyitva maradt egy edzésed: {active.name}</div>
        <div className="text-sm text-zinc-400">Kezdés: {fmtDateTime(draft!.started_at)}. Lezárod a rögzített sorozatokkal, vagy elveted?</div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <button className="btn px-2 text-sm" onClick={async () => {
          if (finishStale(active.id)) { toast('Edzés lezárva.', { tone: 'ok' }); onChange() }
          else if (await confirmDialog('Ebben az edzésben nincs rögzített sorozat', { body: 'Elveted?', ok: 'Elvetés', danger: true })) { discardLocal(active.id); onChange() }
        }}>Lezárás</button>
        <Link to={`/workout/${active.id}`} className="btn-secondary px-2 text-sm">Folytatás</Link>
        <button className="btn-ghost px-2 text-sm text-red-400" onClick={async () => {
          if (await confirmDialog('Elveted ezt az edzést?', { body: 'Minden rögzített sorozat törlődik.', ok: 'Elvetés', danger: true })) { discardLocal(active.id); onChange() }
        }}>Elvetés</button>
      </div>
    </section>
  )
}

/** Élő jelzés: ki edz épp most (az utóbbi 4 órában indított, még nem befejezett edzések). */
function LiveCard() {
  const { me, memberById } = useApp()
  const [live, setLive] = useState<{ id: string; member_id: string; name: string; started_at: string }[]>([])
  useEffect(() => {
    let alive = true
    const load = () => fetchLiveSessions().then((l) => alive && setLive(l.filter((x) => x.member_id !== me!.id))).catch(() => {})
    load()
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, 60_000)
    const onVis = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onVis)
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', onVis) }
  }, [me])
  // tagonként csak a legutóbbi
  const byMember = [...new Map(live.map((x) => [x.member_id, x])).values()]
  if (!byMember.length) return null
  return (
    <section className="card space-y-2">
      <span className="label flex items-center gap-2"><span className="h-2 w-2 animate-pulse rounded-full bg-accent" /> Most edz</span>
      {byMember.map((x) => {
        const m = memberById(x.member_id)
        const mins = Math.max(0, Math.round((Date.now() - Date.parse(x.started_at)) / 60000))
        return (
          <div key={x.id} className="flex items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: m?.color }} />
            <b className="font-semibold">{m?.name}</b>
            <span className="truncate text-zinc-400">{x.name} · {mins < 60 ? `${mins} perce` : `${Math.floor(mins / 60)} ó ${mins % 60} p`}</span>
          </div>
        )
      })}
    </section>
  )
}

type InviteDraft = { title?: string; templateId?: string | null; date?: Date; time?: string }

/** A heti terv mai (vagy következő) edzése. */
function TodayCard({ sessions, onInvite }: { sessions: SessionFull[]; onInvite: (d: InviteDraft) => void }) {
  const { me } = useApp()
  const start = useStartWorkout()
  const [plan, setPlan] = useState<PlanFull | null | undefined>(undefined)
  const [templates, setTemplates] = useState<TemplateFull[]>([])

  useEffect(() => {
    fetchPlan(me!.id).then(setPlan)
    fetchTemplates().then(setTemplates).catch(() => {})
  }, [me])

  if (plan === undefined) return null
  // futótervvel a futókártya a „mai teendő”, nem kell a heti terv ajánlója
  if ((!plan || !plan.plan_days.length) && me!.run_plan) return null
  if (!plan || !plan.plan_days.length)
    return (
      <Link to="/plan" className="card flex items-center gap-3 active:bg-white/5">
        <CalendarCheck size={22} className="shrink-0 text-accent" strokeWidth={1.75} />
        <div className="text-sm"><div className="font-semibold text-zinc-100">Készíts heti edzéstervet</div><div className="text-zinc-500">Megmondod, hány napot és mit szeretnél edzeni, a terv összeáll magától.</div></div>
      </Link>
    )

  const today = todayWeekday()
  const weekStart = startOfWeek().getTime()
  const doneThisWeek = new Set(sessions.filter((s) => s.member_id === me!.id && Date.parse(s.started_at) >= weekStart).map((s) => s.template_id))
  const days = plan.plan_days.filter((d) => d.weekday != null)
  const todays = days.find((d) => d.weekday === today)
  const next = todays ?? days.find((d) => d.weekday! > today) ?? days[0]
  const tpl = templates.find((t) => t.id === next?.template_id)
  if (!next || !tpl) return null
  const done = doneThisWeek.has(tpl.id)
  const isToday = next.weekday === today
  const nextDate = new Date()
  nextDate.setDate(nextDate.getDate() + ((next.weekday! - today + 7) % 7))

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between">
        <span className="label">{isToday ? 'Mai edzés' : `Következő: ${WEEKDAYS[next.weekday! - 1]}`}</span>
        <Link to="/plan" className="text-xs text-zinc-500">Heti terv</Link>
      </div>
      <div>
        <div className="text-xl font-bold">{tpl.name}{next.start_time && <span className="ml-2 text-base font-medium text-zinc-400">{next.start_time.slice(0, 5)}</span>}</div>
        <div className="line-clamp-2 text-sm text-zinc-400">{tpl.template_exercises.length} gyakorlat</div>
      </div>
      {done && isToday
        ? <div className="flex items-center gap-2 text-accent"><CircleCheck size={18} /> Ma már megvolt. Szép munka!</div>
        : <button className="btn w-full" onClick={() => start({ template: tpl })}><Play size={18} strokeWidth={2} /> {isToday ? 'Indítás' : 'Indítás most'}</button>}
      {!(done && isToday) && (
        <button className="btn-secondary w-full py-2.5 text-sm" onClick={() => onInvite({ title: tpl.name, templateId: tpl.id, date: nextDate, time: next.start_time?.slice(0, 5) })}>
          <UserPlus size={17} /> {isToday ? 'Ki jön ma? Meghívás' : 'Edzőtárs meghívása'}
        </button>
      )}
    </section>
  )
}

/** Mások reakciói a saját edzéseimre. */
function ActivityCard() {
  const { me, memberById } = useApp()
  const [items, setItems] = useState<Activity[]>([])
  useEffect(() => {
    const since = localStorage.getItem(SEEN_KEY) ?? new Date(Date.now() - 7 * 864e5).toISOString()
    fetchActivity(me!.id, since).then(setItems).catch(() => {})
  }, [me])
  if (!items.length) return null
  return (
    <section className="card space-y-2">
      <div className="flex items-center justify-between">
        <span className="label">Reakciók az edzéseidre</span>
        <button className="text-xs text-zinc-500" onClick={() => { localStorage.setItem(SEEN_KEY, new Date().toISOString()); setItems([]) }}>Láttam</button>
      </div>
      <ul className="space-y-2">
        {items.slice(0, 6).map((a, i) => (
          <li key={i}>
            <Link to={`/session/${a.session_id}`} className="flex items-start gap-2 text-sm">
              {a.kind === 'like' ? <Heart size={16} className="mt-0.5 shrink-0 text-accent" fill="currentColor" /> : <MessageCircle size={16} className="mt-0.5 shrink-0 text-zinc-400" />}
              <span>
                <b className="font-semibold">{memberById(a.member_id)?.name}</b>{' '}
                {a.kind === 'like' ? 'lájkolta:' : 'kommentelt:'} <span className="text-zinc-300">{a.session_name}</span>
                {a.body && <span className="block text-zinc-400">„{a.body}”</span>}
                <span className="block text-xs text-zinc-600">{fmtDateTime(a.created_at)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
