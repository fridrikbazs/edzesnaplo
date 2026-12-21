import { CalendarCheck, ChevronRight, CircleCheck, CircleUserRound, Dumbbell, Flame, Heart, House, MessageCircle, Play, User, UserPlus, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BeerLine } from '../components/Beer'
import { DeloadCard } from '../components/Deload'
import { confirmDialog, toast } from '../components/Dialogs'
import { Avatar, plannedDays, SectionTitle, SessionRow, WeekStrip } from '../components/HomeParts'
import { InviteSheet, InvitesCard, waitingForMe } from '../components/Invites'
import { PageHead, Segmented } from '../components/PageHead'
import { RunPlanCard } from '../components/Programs'
import { GoalBar } from '../components/Running'
import { sessionStats } from '../components/SessionCard'
import WrappedBanner, { wrappedYear } from '../components/WrappedBanner'
import { fetchActivity, fetchFinishedSessions, fetchInvites, fetchLiveSessions, fetchPlan, fetchSessionDates, fetchTemplates, type Activity, type PlanFull, type TemplateFull } from '../lib/api'
import { fetchBeer, weekStatus, type BeerData } from '../lib/beer'
import { readCache, withCache } from '../lib/cache'
import { fmtDateTime, fmtKm } from '../lib/format'
import { hasPendingFor } from '../lib/outbox'
import { todayWeekday, WEEKDAYS } from '../lib/planner'
import { useSocial } from '../lib/social'
import { findActive, useStartWorkout } from '../lib/start'
import { weekStreak } from '../lib/stats'
import { useApp } from '../lib/store'
import { missingBasics } from '../lib/strength'
import type { Invite, Member, SessionFull } from '../lib/types'
import { allDrafts, discardLocal, finishStale, getDraft } from '../lib/workout'

export function startOfWeek(d = new Date()) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)) // hétfő
  return x
}

const SEEN_KEY = 'edzesnaplo.activitySeen'

type Tab = 'me' | 'team'
type Live = { id: string; member_id: string; name: string; started_at: string }

/** Két fül: „Én” (mai edzés, a hetem, a saját edzéseim) és „Csapat” (ki edz, meghívások, heti állás, a többiek edzései). */
export default function Feed() {
  const { me, members, memberById } = useApp()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'team' ? 'team' : 'me'
  const missing = missingBasics(me!).length > 0
  const [sessions, setSessions] = useState<SessionFull[] | null>(null)
  const [active, setActive] = useState<{ id: string; name: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [invite, setInvite] = useState<InviteDraft | null>(null)
  const [invKey, setInvKey] = useState(0)
  const [invites, setInvites] = useState<Invite[]>([])
  const [dates, setDates] = useState<{ member_id: string; started_at: string }[]>(() => readCache('dates') ?? [])
  const [plan, setPlan] = useState<PlanFull | null | undefined>(undefined)
  const [beer, setBeer] = useState<BeerData | null>(null)
  const [reload, setReload] = useState(0)
  const live = useLive()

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
    fetchPlan(me!.id).then(setPlan)
    fetchBeer().then(setBeer).catch(() => {})
  }, [me, reload])

  const loadInvites = useCallback(() => { fetchInvites(me!.id).then((l) => setInvites(l ?? [])).catch(() => {}) }, [me])
  useEffect(loadInvites, [loadInvites, invKey])

  const all = sessions ?? []
  const mine = all.filter((s) => s.member_id === me!.id)
  const others = all.filter((s) => s.member_id !== me!.id)
  // csak a képernyőn lévő sorokhoz kérünk lájkokat
  const shown = tab === 'me' ? mine.slice(0, 3) : others.slice(0, 10)
  const { get, toggle } = useSocial(shown.map((s) => s.id), me!.id)
  const waiting = waitingForMe(invites, me!.id)

  const list = (own: boolean) => (
    <>
      {err && <p className="px-1 text-sm text-red-400">{err}</p>}
      {!sessions && !err && <p className="px-1 text-zinc-500">Betöltés…</p>}
      {sessions && !shown.length && <p className="px-1 text-sm text-zinc-500">{own ? 'Még nincs rögzített edzésed. Kezdd el az elsőt a lenti zöld gombbal!' : 'A többiek még nem rögzítettek edzést.'}</p>}
      {shown.length > 0 && (
        <ul className="card divide-y divide-line p-0">
          {shown.map((s) => <SessionRow key={s.id} s={s} own={own} social={get(s.id)} onLike={(liked) => toggle(s.id, liked, s, me!.name)} pending={hasPendingFor(s.id)} />)}
        </ul>
      )}
    </>
  )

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
      <div className="space-y-4 p-3">
        <Segmented<Tab> value={tab} onChange={(id) => setParams(id === 'me' ? {} : { tab: id }, { replace: true })} tabs={[
          { id: 'me', label: 'Én', icon: User },
          { id: 'team', label: 'Csapat', icon: Users, badge: waiting > 0
            ? <span className="absolute left-1/2 top-1 ml-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent-2 px-1 text-[10px] font-bold text-black" aria-label={`${waiting} meghívás vár rád`}>{waiting}</span>
            : live.length > 0 && <span className="absolute left-1/2 top-1.5 ml-3 h-2 w-2 animate-pulse rounded-full bg-accent" aria-label="Valaki épp edz" /> },
        ]} />

        {active && <ActiveCard active={active} onChange={() => { setActive(null); setReload((k) => k + 1) }} />}

        {tab === 'me' ? (
          <>
            {!active && <TodayCard plan={plan} sessions={mine} invites={invites} onInvite={setInvite} />}
            {me!.run_plan && <RunPlanCard />}
            <MyWeek plan={plan} sessions={mine} streak={weekStreak([...dates, ...mine], me!.id)} />
            <ActivityCard />
            <DeloadCard />
            <section>
              <SectionTitle to={mine.length ? '/history' : undefined}>Legutóbbi edzéseid</SectionTitle>
              {list(true)}
            </section>
            {wrappedYear() && <WrappedBanner year={wrappedYear()!} />}
          </>
        ) : (
          <>
            {live.map((x) => <LiveRow key={x.id} x={x} m={memberById(x.member_id)} />)}
            <InvitesCard refreshKey={invKey} onInvite={() => setInvite({})} onChanged={loadInvites} />
            {sessions && <TeamWeek members={members} sessions={all} dates={dates} beer={beer} />}
            <section>
              <SectionTitle to={others.length ? '/history?who=all' : undefined}>A többiek edzései</SectionTitle>
              {list(false)}
            </section>
          </>
        )}
        {invite && <InviteSheet {...invite} onClose={() => setInvite(null)} onSent={() => { toast('Meghívás elküldve.', { tone: 'ok' }); setInvKey((k) => k + 1) }} />}
      </div>
    </>
  )
}

const thisWeek = (sessions: SessionFull[]) => sessions.filter((s) => Date.parse(s.started_at) >= startOfWeek().getTime())

/** A saját hetem: napok, terv szerinti állás, heti km cél, sorozat. */
function MyWeek({ plan, sessions, streak }: { plan: PlanFull | null | undefined; sessions: SessionFull[]; streak: number }) {
  const { me, exerciseById } = useApp()
  const week = thisWeek(sessions)
  const doneOn = new Set(week.map((s) => ((new Date(s.started_at).getDay() + 6) % 7) + 1))
  const plannedOn = plannedDays(plan)
  // heti terv nélkül a futóterv napjai a tervezettek
  if (!plannedOn.size) for (const wd of me!.run_plan?.weekdays ?? []) plannedOn.add(wd)
  const planned = weekStatus([me!.id], plan ? [plan] : [], week)[0].planned
  const goal = Number(me!.weekly_km_goal)
  const km = goal > 0 ? week.reduce((a, s) => a + sessionStats(s, exerciseById).distance, 0) : 0
  return (
    <section className="card space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[17px] font-bold">A heted</h2>
        <span className="text-sm text-zinc-400">{planned ? `${week.length}/${planned}` : week.length} edzés</span>
      </div>
      <WeekStrip doneOn={doneOn} plannedOn={plannedOn} />
      {goal > 0 && <GoalBar doneM={km} goalKm={goal} />}
      {streak > 1 && <p className="flex items-center gap-1.5 text-sm text-zinc-300"><Flame size={16} className="text-amber-400" />{streak} hete minden héten edzettél</p>}
    </section>
  )
}

/** Heti állás tagonként, alatta egy sorban a sörszámláló. */
function TeamWeek({ members, sessions, dates, beer }: { members: Member[]; sessions: SessionFull[]; dates: { member_id: string; started_at: string }[]; beer: BeerData | null }) {
  const { me, exerciseById } = useApp()
  const week = thisWeek(sessions)
  const status = weekStatus(members.map((m) => m.id), beer?.plans ?? [], week)
  const rows = members.map((m) => {
    const stats = week.filter((s) => s.member_id === m.id).map((s) => sessionStats(s, exerciseById))
    return {
      m, st: status.find((x) => x.memberId === m.id)!,
      vol: stats.reduce((a, b) => a + b.vol, 0),
      km: stats.reduce((a, b) => a + b.distance, 0),
      streak: weekStreak([...dates, ...sessions], m.id),
    }
  }).sort((a, b) => b.st.done - a.st.done || b.vol - a.vol || b.km - a.km)
  return (
    <section className="card p-0">
      <div className="space-y-4 p-4">
        <h2 className="text-[17px] font-bold">Heti állás</h2>
        <ul className="space-y-4">
          {rows.map(({ m, st, vol, km, streak }) => {
            const goal = Number(m.weekly_km_goal)
            const facts = [vol > 0 && `${Math.round(vol).toLocaleString('hu-HU')} kg`, (km > 0 || goal > 0) && (goal > 0 ? `${fmtKm(km)} a ${goal.toLocaleString('hu-HU')} km-ből` : fmtKm(km))].filter(Boolean).join(' · ')
            return (
              <li key={m.id} className="flex items-center gap-3">
                <Avatar m={m} size={36} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-baseline gap-2 text-sm">
                    <span className="font-semibold">{m.id === me!.id ? 'Te' : m.name}</span>
                    {streak > 0 && <span className="flex items-center gap-0.5 self-center text-xs text-amber-400" aria-label={`${streak} hét egymás után`}><Flame size={13} />{streak}</span>}
                    <span className="ml-auto truncate text-xs text-zinc-500">{facts}</span>
                    <span className="shrink-0 tabular text-zinc-300">{st.planned ? `${st.done}/${st.planned}` : `${st.done} edzés`}</span>
                  </div>
                  {st.planned > 0 && (
                    <div className="flex gap-1" aria-hidden>
                      {Array.from({ length: st.planned }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < st.done ? 'bg-accent' : 'bg-white/10'}`} />)}
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      {beer && <BeerLine data={{ ...beer, week }} />}
    </section>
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

/** Élő jelzés: ki edz épp most a többiek közül (az utóbbi 4 órában indított, még nem befejezett edzések). */
function useLive(): Live[] {
  const { me } = useApp()
  const [live, setLive] = useState<Live[]>([])
  useEffect(() => {
    let alive = true
    const load = () => fetchLiveSessions().then((l) => alive && setLive(l.filter((x) => x.member_id !== me!.id))).catch(() => {})
    load()
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, 60_000)
    const onVis = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onVis)
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', onVis) }
  }, [me])
  // a lista a legújabbal kezdődik, tagonként az elsőt (a legutóbb indítottat) tartjuk meg
  return live.filter((x, i) => live.findIndex((y) => y.member_id === x.member_id) === i)
}

function LiveRow({ x, m }: { x: Live; m?: Member }) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(x.started_at)) / 60000))
  return (
    <section className="flex items-center gap-3 rounded-2xl border border-accent/30 bg-accent/10 p-3">
      <Avatar m={m} />
      <div className="min-w-0 flex-1 text-sm leading-snug">
        <div><b className="font-semibold">{m?.name}</b> épp edz</div>
        <div className="truncate text-zinc-400">{x.name} · {mins < 60 ? `${mins} perce` : `${Math.floor(mins / 60)} ó ${mins % 60} p`}</div>
      </div>
      <span className="mr-1 h-2.5 w-2.5 animate-pulse rounded-full bg-accent" />
    </section>
  )
}

type InviteDraft = { title?: string; templateId?: string | null; date?: Date; time?: string }

/** A heti terv mai (vagy következő) edzése. */
function TodayCard({ plan, sessions, invites, onInvite }: { plan: PlanFull | null | undefined; sessions: SessionFull[]; invites: Invite[]; onInvite: (d: InviteDraft) => void }) {
  const { me, exerciseById, memberById } = useApp()
  const start = useStartWorkout()
  const [templates, setTemplates] = useState<TemplateFull[]>([])

  useEffect(() => {
    fetchTemplates().then(setTemplates).catch(() => {})
  }, [])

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

  const names = [...tpl.template_exercises].sort((a, b) => a.position - b.position).map((te) => exerciseById(te.exercise_id)?.name).filter(Boolean)
  const time = next.start_time?.slice(0, 5)
  // akik a megbeszélt közös edzésre aznap jönnek
  const partners = [...new Set(invites
    .filter((i) => i.status === 'accepted' && new Date(i.starts_at).toDateString() === nextDate.toDateString())
    .map((i) => memberById(i.from_member === me!.id ? i.to_member : i.from_member)?.name).filter(Boolean))]

  return (
    <section className={`relative overflow-hidden rounded-3xl border p-5 ${isToday ? 'border-accent/30 bg-gradient-to-br from-accent/[0.16] via-accent/[0.05] to-transparent' : 'border-line bg-panel'}`}>
      <Dumbbell size={130} strokeWidth={1} className={`pointer-events-none absolute -right-7 -top-7 rotate-12 ${isToday ? 'text-accent/10' : 'text-white/[0.04]'}`} />
      <div className="relative">
        <div className={`label ${isToday ? 'text-accent' : ''}`}>{isToday ? 'Mai edzés' : `Következő: ${WEEKDAYS[next.weekday! - 1]}`}{time && ` · ${time}`}</div>
        <h2 className="mt-1 text-[26px] font-extrabold leading-tight">{tpl.name}</h2>
        <p className="mt-1 text-sm leading-snug text-zinc-400">{names.slice(0, 3).join(', ')}{names.length > 3 && <span className="whitespace-nowrap"> és még {names.length - 3}</span>}</p>
        {partners.length > 0 && <p className="mt-2 flex items-center gap-1.5 text-sm text-zinc-200"><Users size={15} className="shrink-0 text-accent" />{partners.join(', ')} is jön</p>}
        {done && isToday
          ? <div className="mt-4 flex items-center gap-2 text-accent"><CircleCheck size={18} /> Ma már megvolt. Szép munka!</div>
          : (
            <div className="mt-4 flex gap-2">
              <button className={`${isToday ? 'btn' : 'btn-secondary'} flex-1`} onClick={() => start({ template: tpl })}><Play size={18} strokeWidth={2} /> {isToday ? 'Indítás' : 'Indítás most'}</button>
              <button className="btn-secondary px-4" aria-label="Edzőtárs meghívása" onClick={() => onInvite({ title: tpl.name, templateId: tpl.id, date: nextDate, time })}><UserPlus size={19} /></button>
            </div>
          )}
      </div>
    </section>
  )
}

/** Mások reakciói a saját edzéseimre. */
function ActivityCard() {
  const { me, memberById } = useApp()
  const [items, setItems] = useState<Activity[]>([])
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const since = localStorage.getItem(SEEN_KEY) ?? new Date(Date.now() - 7 * 864e5).toISOString()
    fetchActivity(me!.id, since).then(setItems).catch(() => {})
  }, [me])
  if (!items.length) return null
  if (!open) {
    const a = items.find((x) => x.kind === 'comment') ?? items[0]
    const who = memberById(a.member_id)?.name
    return (
      <button className="card flex w-full items-center gap-3 p-3 text-left text-sm active:bg-white/5" onClick={() => setOpen(true)}>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-2/15 text-accent-2">{a.kind === 'like' ? <Heart size={18} /> : <MessageCircle size={18} />}</span>
        <span className="min-w-0 flex-1 leading-snug">
          <span className="block"><b className="font-semibold">{who}</b> {a.kind === 'like' ? 'lájkolta az edzésed' : 'kommentelt'}{items.length > 1 && ` · még ${items.length - 1} reakció`}</span>
          <span className="block truncate text-zinc-400">{a.body ? `„${a.body}”` : a.session_name}</span>
        </span>
        <ChevronRight size={17} className="shrink-0 text-zinc-600" />
      </button>
    )
  }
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
