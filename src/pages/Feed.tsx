import { CalendarCheck, CircleCheck, CircleUserRound, Heart, MessageCircle, Play, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BeerCard } from '../components/Beer'
import Header from '../components/Header'
import { InviteSheet, InvitesCard } from '../components/Invites'
import SessionCard, { sessionStats } from '../components/SessionCard'
import { fetchActivity, fetchFinishedSessions, fetchPlan, fetchTemplates, type Activity, type PlanFull, type TemplateFull } from '../lib/api'
import { withCache } from '../lib/cache'
import { fmtDateTime, fmtKm } from '../lib/format'
import { hasPendingFor } from '../lib/outbox'
import { todayWeekday, WEEKDAYS } from '../lib/planner'
import { useSocial } from '../lib/social'
import { findActive, useStartWorkout } from '../lib/start'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'
import { allDrafts } from '../lib/workout'

export function startOfWeek(d = new Date()) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)) // hétfő
  return x
}

const SEEN_KEY = 'edzesnaplo.activitySeen'

export default function Feed() {
  const { me, members, exerciseById } = useApp()
  const [sessions, setSessions] = useState<SessionFull[] | null>(null)
  const [active, setActive] = useState<{ id: string; name: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [invite, setInvite] = useState<InviteDraft | null>(null)
  const [invKey, setInvKey] = useState(0)

  useEffect(() => {
    withCache('feed', () => fetchFinishedSessions({ limit: 40 }))
      .then((list) => {
        // a még fel nem töltött, de már befejezett saját edzések is látszódjanak
        const local = allDrafts().filter((d) => d.finished_at && !list.some((s) => s.id === d.id))
        setSessions([...local, ...list].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at)))
      })
      .catch((e) => setErr(e.message))
    findActive(me!.id).then(setActive)
  }, [me])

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
      <Header
        title={`Szia, ${me!.name}!`}
        right={<Link to="/profile" className="icon-btn text-zinc-300" aria-label="Profil"><CircleUserRound size={24} strokeWidth={1.5} /></Link>}
      />
      <div className="space-y-5 p-3">
        {active && (
          <Link to={`/workout/${active.id}`} className="btn w-full"><Play size={18} strokeWidth={2} /> Folyamatban: {active.name}</Link>
        )}

        {!active && <TodayCard sessions={sessions ?? []} onInvite={setInvite} />}

        <InvitesCard refreshKey={invKey} onInvite={() => setInvite({})} />
        {invite && <InviteSheet {...invite} onClose={() => setInvite(null)} onSent={() => setInvKey((k) => k + 1)} />}

        <ActivityCard />

        <BeerCard />

        <section>
          <h2 className="label mb-2">Ezen a héten</h2>
          <div className="grid grid-cols-2 gap-2">
            {week.map(({ m, count, vol, km }) => (
              <div key={m.id} className="card p-3" style={{ borderLeft: `4px solid ${m.color}` }}>
                <div className="font-semibold">{m.name}</div>
                <div className="text-2xl font-bold">{count} <span className="text-sm font-normal text-zinc-400">edzés</span></div>
                <div className="text-xs text-zinc-400">
                  {Math.round(vol).toLocaleString('hu-HU')} kg{km > 0 && ` · ${fmtKm(km)}`}
                </div>
              </div>
            ))}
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
