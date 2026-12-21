import { ChartNoAxesCombined, Check, PersonStanding, Swords, Trophy } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BadgesCard } from '../components/Badges'
import { Heatmap, HeadToHead } from '../components/Compare'
import ExerciseSelect from '../components/ExerciseSelect'
import { DeloadCard } from '../components/Deload'
import BodyMap, { LevelLegend } from '../components/BodyMap'
import { RunCard } from '../components/Running'
import { CategoryBars, WeeklyBars, WeeklyLines } from '../components/Charts'
import Header from '../components/Header'
import RecordsWall from '../components/RecordsWall'
import { fetchFinishedSessions, fetchPlan } from '../lib/api'
import { idbGet, idbSet } from '../lib/idb'
import { allDrafts } from '../lib/workout'
import { GRADE_LABEL, summarizeWeek } from '../lib/weekly'
import { weeklyMuscleSets, type MuscleStatus } from '../lib/muscleSets'
import { startOfWeek } from './Feed'
import { fmtDate, fmtKg } from '../lib/format'
import {
  exerciseProgress, favorites, inPeriod, lastWeeks, METRIC_LABEL, personalRecords, sessionKm,
  sessionVolume, setsByMuscle, trend, weekly, weekStreak, type ProgressMetric,
} from '../lib/stats'
import { analyzeMember, LEVELS, MUSCLES, profileComplete, STANDARDS, type MuscleId } from '../lib/strength'
import { useApp } from '../lib/store'
import type { Exercise, SessionFull } from '../lib/types'

const CACHE_KEY = 'stats.sessions'

/** A még fel nem töltött, de már befejezett saját edzések is számítsanak. */
function withLocal(list: SessionFull[]): SessionFull[] {
  const local = allDrafts().filter((d) => d.finished_at && !(d as { editing?: boolean }).editing && !list.some((s) => s.id === d.id))
  return local.length ? [...local, ...list].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at)) : list
}

const PERIODS = [
  { weeks: 4, label: '4 hét' },
  { weeks: 12, label: '12 hét' },
  { weeks: 26, label: '6 hónap' },
  { weeks: 52, label: '1 év' },
]

export default function Stats() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab = raw === 'body' || raw === 'records' || raw === 'vs' ? raw : 'charts'
  const [sessions, setSessions] = useState<SessionFull[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [attempt, setAttempt] = useState(0)

  // 1) azonnal a telefonon tárolt legutóbbi példány (net nélkül is), 2) a háttérben friss adat
  useEffect(() => {
    let alive = true
    idbGet<SessionFull[]>(CACHE_KEY).then((c) => { if (alive && c) setSessions((cur) => cur ?? withLocal(c)) })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    let alive = true
    setErr(null)
    setRefreshing(true)
    // időkorlát: telefonon a háttérből visszatérve az első kérés néha „beragad”, ilyenkor újrakérjük
    const get = () => {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 15000)
      return fetchFinishedSessions({ limit: 5000, signal: ctrl.signal }).finally(() => clearTimeout(t))
    }
    get().catch(() => new Promise((r) => setTimeout(r, 1500)).then(get))
      .then((s) => {
        void idbSet(CACHE_KEY, s)
        if (alive) setSessions(withLocal(s))
      })
      .catch((e: Error) => alive && setErr(e.name === 'AbortError' ? 'időtúllépés (gyenge a net?)' : e.message))
      .finally(() => alive && setRefreshing(false))
    return () => { alive = false }
  }, [attempt])

  // ha hibával maradt, és az app újra előtérbe kerül vagy visszajön a net, magától újrapróbálja
  useEffect(() => {
    if (!err) return
    const retry = () => { if (document.visibilityState === 'visible') setAttempt((a) => a + 1) }
    document.addEventListener('visibilitychange', retry)
    window.addEventListener('online', retry)
    return () => { document.removeEventListener('visibilitychange', retry); window.removeEventListener('online', retry) }
  }, [err])

  return (
    <>
      <Header title="Statisztika" />
      <div className="grid grid-cols-4 gap-1 p-3 pb-0">
        {([
          ['charts', ChartNoAxesCombined, 'Grafikon'],
          ['body', PersonStanding, 'Izmok'],
          ['records', Trophy, 'Rekordok'],
          ['vs', Swords, 'Párbaj'],
        ] as const).map(([id, Icon, label]) => (
          <button key={id} className={`${tab === id ? 'chip-on' : 'chip'} flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-xs`}
            onClick={() => setParams(id === 'charts' ? {} : { tab: id }, { replace: true })}>
            <Icon size={16} strokeWidth={1.75} /> {label}
          </button>
        ))}
      </div>
      {err && (
        <div className="flex items-center gap-2 p-3 pb-0 text-sm">
          <p className="flex-1 text-amber-300">{sessions ? 'Nem sikerült frissíteni, a legutóbbi adatot látod.' : `Nem sikerült betölteni: ${err}`}</p>
          <button className="btn-secondary px-3 py-1.5 text-sm" onClick={() => setAttempt(attempt + 1)}>Újra</button>
        </div>
      )}
      {!err && refreshing && sessions && <p className="px-3 pt-2 text-xs text-zinc-500">Frissítés…</p>}
      {!sessions && !err && <p className="p-3 text-zinc-500">Betöltés…</p>}
      {sessions && (tab === 'charts' ? <Charts sessions={sessions} /> : tab === 'records' ? <RecordsWall sessions={sessions} /> : tab === 'vs' ? <HeadToHead sessions={sessions} /> : <Body sessions={sessions} />)}
    </>
  )
}

function Card({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="card space-y-2 p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-panel-2 p-3">
      <div className="text-xl font-bold">{value}</div>
      <div className="text-xs text-zinc-400">{label}</div>
    </div>
  )
}

const GRADE_STYLE = {
  rest: 'text-zinc-400 border-line-2',
  low: 'text-amber-300 border-amber-400/40',
  good: 'text-accent border-accent/40',
  perfect: 'text-black bg-accent border-accent',
} as const

/** Heti összefoglaló kártya: ez a hét / múlt hét. */
function WeekCard({ sessions }: { sessions: SessionFull[] }) {
  const { me, exerciseById } = useApp()
  const [prev, setPrev] = useState(false)
  const [planned, setPlanned] = useState<number[] | null>(null)
  useEffect(() => {
    fetchPlan(me!.id).then((p) => setPlanned(p ? [...new Set(p.plan_days.map((d) => d.weekday).filter((d): d is number => d != null))] : null)).catch(() => {})
  }, [me])
  const sum = useMemo(() => {
    const ws = startOfWeek()
    if (prev) ws.setDate(ws.getDate() - 7)
    return summarizeWeek(sessions, me!.id, exerciseById, ws, planned)
  }, [sessions, me, exerciseById, planned, prev])
  return (
    <section className="card space-y-2 p-3">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-semibold">{prev ? 'A múlt heted' : 'A heted eddig'}</h2>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${GRADE_STYLE[sum.grade]}`}>{GRADE_LABEL[sum.grade]}</span>
      </div>
      <p className="text-xs text-zinc-400">{sum.text}</p>
      <p className="text-sm text-zinc-200">{sum.verdict}</p>
      <MuscleWeekBars sessions={sessions} prev={prev} />
      <div className="flex gap-1.5 pt-1">
        <button className={`${!prev ? 'chip-on' : 'chip'} text-xs`} onClick={() => setPrev(false)}>Ez a hét</button>
        <button className={`${prev ? 'chip-on' : 'chip'} text-xs`} onClick={() => setPrev(true)}>Múlt hét</button>
      </div>
    </section>
  )
}

const BAR: Record<MuscleStatus, string> = { none: 'bg-zinc-700', low: 'bg-amber-400', ok: 'bg-accent', high: 'bg-red-400' }

/** Heti munkasorozatok izomcsoportonként, az ajánlott sávval (halvány zöld mező). */
function MuscleWeekBars({ sessions, prev }: { sessions: SessionFull[]; prev: boolean }) {
  const { me, exerciseById } = useApp()
  const rows = useMemo(() => {
    const ws = startOfWeek()
    if (prev) ws.setDate(ws.getDate() - 7)
    return weeklyMuscleSets(sessions, me!.id, exerciseById, ws)
  }, [sessions, me, exerciseById, prev])
  if (!rows.some((r) => r.sets > 0)) return null
  const scale = Math.max(32, ...rows.map((r) => r.sets + 2))
  const low = rows.filter((r) => r.status === 'low' || (r.status === 'none' && r.min > 0))
  const high = rows.filter((r) => r.status === 'high')
  return (
    <div className="space-y-1.5 border-t border-line pt-2">
      <div className="flex items-baseline justify-between">
        <span className="label">Sorozatok izomcsoportonként</span>
        <span className="text-[10px] text-zinc-500">zöld sáv = ajánlott</span>
      </div>
      {rows.map((r) => (
        <div key={r.id} className="flex items-center gap-2 text-xs">
          <span className="w-16 shrink-0 text-zinc-300">{r.label}</span>
          <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-white/5">
            {r.max > 0 && <div className="absolute inset-y-0 bg-accent/15" style={{ left: `${(r.min / scale) * 100}%`, width: `${((r.max - r.min) / scale) * 100}%` }} />}
            <div className={`absolute inset-y-0.5 left-0 rounded-full ${BAR[r.status]}`} style={{ width: `${Math.min(100, (r.sets / scale) * 100)}%` }} />
          </div>
          <span className={`w-14 shrink-0 text-right tabular ${r.status === 'low' ? 'text-amber-300' : r.status === 'high' ? 'text-red-300' : r.status === 'ok' ? 'text-accent' : 'text-zinc-500'}`}>
            {r.sets.toLocaleString('hu-HU')}{r.min > 0 && <span className="text-zinc-600">/{r.min}+</span>}
          </span>
        </div>
      ))}
      {(low.length > 0 || high.length > 0) && (
        <p className="pt-0.5 text-xs text-zinc-400">
          {low.length > 0 && <>{prev ? 'Elmaradt' : 'Még kevés'}: {low.map((r) => r.label.toLowerCase()).join(', ')}. </>}
          {high.length > 0 && <>Sok: {high.map((r) => r.label.toLowerCase()).join(', ')} (nehéz kipihenni).</>}
        </p>
      )}
      <p className="text-[10px] text-zinc-600">A segítő izom fél sorozatot kap (pl. fekvenyomásnál a tricepsz).</p>
    </div>
  )
}

function Charts({ sessions }: { sessions: SessionFull[] }) {
  const { me, members, exerciseById } = useApp()
  const [others, setOthers] = useState<string[]>([])
  const [periodWeeks, setPeriodWeeks] = useState(12)
  const [metric, setMetric] = useState<ProgressMetric>('e1rm')

  const shown = members.filter((m) => m.id === me!.id || others.includes(m.id))
  const ids = shown.map((m) => m.id)
  const weeks = useMemo(() => lastWeeks(periodWeeks), [periodWeeks])
  const period = useMemo(() => inPeriod(sessions, weeks), [sessions, weeks])
  const mine = period.filter((s) => s.member_id === me!.id)

  const favs = useMemo(() => favorites(sessions, me!.id), [sessions, me])
  const favCounts = useMemo(() => new Map(favs.map((f) => [f.exerciseId, f.sessions])), [favs])
  const exerciseOptions = useMemo(() => {
    const done = new Set(sessions.filter((s) => ids.includes(s.member_id)).flatMap((s) => s.session_exercises.map((se) => se.exercise_id)))
    const rank = new Map(favs.map((f, i) => [f.exerciseId, i]))
    return [...done]
      .map((id) => exerciseById(id))
      .filter((e) => e && (e.tracking_type === 'weight_reps' || e.tracking_type === 'reps'))
      .sort((a, b) => (rank.get(a!.id) ?? 999) - (rank.get(b!.id) ?? 999) || a!.name.localeCompare(b!.name))
  }, [sessions, ids, favs, exerciseById])
  const [exerciseId, setExerciseId] = useState<string | null>(null)
  const ex = exerciseById(exerciseId ?? '') ?? exerciseOptions[0]
  const metrics: ProgressMetric[] = ex?.tracking_type === 'reps' ? ['reps'] : ['e1rm', 'max', 'volume']
  const m = metrics.includes(metric) ? metric : metrics[0]
  const progress = useMemo(() => (ex ? exerciseProgress(period, ex.id, ids, weeks, m) : []), [period, ex, ids, weeks, m])

  const km = sessionKm(exerciseById)
  const totalKm = mine.reduce((a, s) => a + km(s), 0)
  const totalVol = mine.reduce((a, s) => a + sessionVolume(s), 0)
  const totalMin = mine.reduce((a, s) => a + (Date.parse(s.finished_at!) - Date.parse(s.started_at)) / 60000, 0)
  const anyKm = period.some((s) => ids.includes(s.member_id) && km(s) > 0)
  const muscleData = setsByMuscle(period, ids, exerciseById).sort((a, b) => (Number(b[me!.id]) || 0) - (Number(a[me!.id]) || 0))
  const prs = personalRecords(sessions, me!.id, exerciseById).slice(0, 5)

  return (
    <div className="space-y-3 p-3">
      <WeekCard sessions={sessions} />
      <DeloadCard sessions={sessions} />
      <section className="card p-3"><Heatmap sessions={sessions} member={me!} title="Edzésnapjaid" /></section>
      <BadgesCard sessions={sessions} />
      <div className="space-y-2">
        <div className="flex gap-2 overflow-x-auto">
          {PERIODS.map((p) => (
            <button key={p.weeks} className={periodWeeks === p.weeks ? 'chip-on' : 'chip'} onClick={() => setPeriodWeeks(p.weeks)}>{p.label}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-400">Összehasonlítás:</span>
          {members.filter((x) => x.id !== me!.id).map((x) => {
            const on = others.includes(x.id)
            return (
              <button key={x.id} className={`${on ? 'chip-on' : 'chip'} flex items-center gap-1.5`}
                onClick={() => setOthers(on ? others.filter((o) => o !== x.id) : [...others, x.id])}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.color }} />
                {on && <Check size={14} strokeWidth={2.5} />}{x.name}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Tile label="edzés" value={String(mine.length)} />
        <Tile label="edzés / hét" value={(mine.length / periodWeeks).toLocaleString('hu-HU', { maximumFractionDigits: 1 })} />
        <Tile label="hét egymás után" value={String(weekStreak(sessions, me!.id))} />
        <Tile label="volumen" value={`${(totalVol / 1000).toLocaleString('hu-HU', { maximumFractionDigits: 1 })} t`} />
        <Tile label="futás" value={`${totalKm.toLocaleString('hu-HU', { maximumFractionDigits: 1 })} km`} />
        <Tile label="edzésidő" value={`${Math.round(totalMin / 60)} óra`} />
      </div>

      <Card title="Gyakorlat fejlődése">
        {exerciseOptions.length === 0 ? (
          <p className="text-sm text-zinc-500">Még nincs súlyzós gyakorlat rögzítve.</p>
        ) : (
          <>
            <ExerciseSelect options={exerciseOptions as Exercise[]} value={ex ?? undefined} onChange={setExerciseId} counts={favCounts} />
            {metrics.length > 1 && (
              <div className="flex gap-2">
                {metrics.map((k) => (
                  <button key={k} className={m === k ? 'chip-on' : 'chip'} onClick={() => setMetric(k)}>
                    {k === 'e1rm' ? 'Becsült 1RM' : k === 'max' ? 'Max súly' : 'Volumen'}
                  </button>
                ))}
              </div>
            )}
            <p className="text-xs text-zinc-500">Heti legjobb · {METRIC_LABEL[m]}</p>
            <WeeklyLines data={progress} members={shown} unit={m === 'reps' ? 'ism.' : 'kg'} />
            <ul className="space-y-0.5 text-sm">
              {shown.map((x) => {
                const t = trend(progress, x.id)
                if (!t) return null
                const unit = m === 'reps' ? ' ism.' : ' kg'
                return (
                  <li key={x.id} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.color }} />
                    <span className="text-zinc-300">{x.name}:</span>
                    <span>{t.first.toLocaleString('hu-HU')}{unit} → {t.last.toLocaleString('hu-HU')}{unit}</span>
                    <span className={t.pct >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                      ({t.pct >= 0 ? '+' : ''}{t.pct.toFixed(1)}%)
                    </span>
                  </li>
                )
              })}
            </ul>
            {ex && <Link to={`/exercises/${ex.id}`} className="text-sm text-emerald-400">Részletek: {ex.name} →</Link>}
          </>
        )}
      </Card>

      <Card title="Edzések hetente">
        <WeeklyBars data={weekly(period, ids, weeks, () => 1)} members={shown} unit="edzés" />
      </Card>

      <Card title="Heti volumen">
        <p className="text-xs text-zinc-500">Megmozgatott összsúly (ismétlés × kg) hetente</p>
        <WeeklyLines data={weekly(period, ids, weeks, sessionVolume)} members={shown} unit="kg" />
      </Card>

      <Card title="Izomcsoportok terhelése">
        <p className="text-xs text-zinc-500">Munkasorozatok száma az időszakban</p>
        {muscleData.length ? (
          <CategoryBars data={muscleData} members={shown} categoryKey="muscle" unit="sorozat" />
        ) : <p className="text-sm text-zinc-500">Nincs adat az időszakban.</p>}
      </Card>

      <RunCard sessions={sessions} periodStart={weeks[0]} />

      {anyKm && (
        <Card title="Futás hetente">
          <WeeklyBars data={weekly(period, ids, weeks, km)} members={shown} unit="km" />
        </Card>
      )}

      <Card title="Kedvenc gyakorlataid">
        {favs.length === 0 && <p className="text-sm text-zinc-500">Még nincs adat.</p>}
        <ol className="space-y-2">
          {favs.slice(0, 5).map((f, i) => {
            const e = exerciseById(f.exerciseId)
            const pct = (f.sessions / favs[0].sessions) * 100
            return (
              <li key={f.exerciseId}>
                <Link to={`/exercises/${f.exerciseId}`} className="block">
                  <div className="flex justify-between text-sm">
                    <span>{i + 1}. {e?.name}</span>
                    <span className="text-zinc-400">{f.sessions} alkalom · {f.sets} sorozat</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-white/5">
                    <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: me!.color }} />
                  </div>
                </Link>
              </li>
            )
          })}
        </ol>
      </Card>

      <Card title="Személyes rekordok" right={<Link to="/stats?tab=records" className="text-xs text-emerald-400">Rekordok fala →</Link>}>
        {prs.length === 0 && <p className="text-sm text-zinc-500">Még nincs adat.</p>}
        <table className="w-full text-sm">
          {prs.length > 0 && (
            <thead className="text-left text-xs text-zinc-500">
              <tr><th className="pb-1 font-normal">Gyakorlat</th><th className="pb-1 text-right font-normal">Becsült 1RM</th><th className="pb-1 text-right font-normal">Max</th></tr>
            </thead>
          )}
          <tbody>
            {prs.map((p) => (
              <tr key={p.exerciseId} className="border-t border-line">
                <td className="py-1.5">
                  <Link to={`/exercises/${p.exerciseId}`}>{exerciseById(p.exerciseId)?.name}</Link>
                  <div className="text-xs text-zinc-500">{fmtDate(p.date)}</div>
                </td>
                <td className="py-1.5 text-right">{p.e1rm ? fmtKg(Math.round(p.e1rm * 10) / 10) : '–'}</td>
                <td className="py-1.5 text-right text-zinc-300">{p.maxKg ? fmtKg(p.maxKg) : `${p.maxReps} ism.`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

function Body({ sessions }: { sessions: SessionFull[] }) {
  const { me, members, exerciseById } = useApp()
  const [who, setWho] = useState(me!.id)
  const [sel, setSel] = useState<MuscleId | null>(null)
  const member = members.find((x) => x.id === who)!
  const results = useMemo(() => analyzeMember(member, sessions, exerciseById), [member, sessions, exerciseById])
  const complete = profileComplete(member)
  const r = sel ? results[sel] : null
  const ranked = (Object.keys(MUSCLES) as MuscleId[])
    .map((k) => results[k])
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))

  return (
    <div className="space-y-3 p-3">
      <div className="flex gap-2 overflow-x-auto">
        {members.map((x) => (
          <button key={x.id} className={who === x.id ? 'chip-on' : 'chip'} onClick={() => { setWho(x.id); setSel(null) }}>{x.name}</button>
        ))}
      </div>

      {!complete && (
        <div className="card border-amber-500/40 text-sm">
          {member.id === me!.id ? (
            <>A pontos szintekhez add meg a testsúlyodat és a nemedet. <Link to="/profile" className="text-emerald-400">Profil kitöltése →</Link></>
          ) : (
            <>{member.name} még nem töltötte ki a profilját (testsúly, nem), ezért csak a saját testsúlyos gyakorlatai számítanak.</>
          )}
        </div>
      )}

      <div className="card p-3">
        <BodyMap results={results} selected={sel} onSelect={setSel} />
        <LevelLegend />
      </div>

      {r ? (
        <Card title={MUSCLES[r.muscle]} right={r.level != null && <LevelChip level={r.level} />}>
          {r.exercises.length === 0 ? (
            <p className="text-sm text-zinc-500">
              Ehhez az izomcsoporthoz még nincs mért gyakorlat. Ilyenek számítanak: {Object.entries(STANDARDS).filter(([, s]) => s.muscles.includes(r.muscle)).map(([n]) => n).join(', ')}.
            </p>
          ) : (
            <ul className="space-y-2">
              {r.exercises.map((x) => (
                <li key={x.exercise.id} className="text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Link to={`/exercises/${x.exercise.id}`} className="font-medium">{x.exercise.name}</Link>
                    <LevelChip level={Math.floor(x.score)} />
                  </div>
                  <div className="text-zinc-400">Csúcs: {x.best}</div>
                  {x.nextTarget && <div className="text-xs text-zinc-500">Következő szint – {x.nextTarget}</div>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <p className="text-center text-sm text-zinc-500">Koppints egy izomcsoportra a részletekért.</p>
      )}

      <Card title="Összesítés">
        <ul className="divide-y divide-line text-sm">
          {ranked.map((x) => (
            <li key={x.muscle}>
              <button className="flex w-full items-center justify-between py-2 text-left" onClick={() => setSel(x.muscle)}>
                <span>{MUSCLES[x.muscle]}</span>
                {x.level != null ? <LevelChip level={x.level} /> : <span className="text-xs text-zinc-500">nincs adat</span>}
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <p className="text-xs leading-relaxed text-zinc-500">
        A szintet a gyakorlatonkénti legjobb becsült 1RM (Epley-képlet) és a testsúly aránya adja, nemhez és korhoz igazítva;
        testsúlyos gyakorlatoknál a max ismétlésszám, plankónál az idő. Kézisúlyzónál egy súlyzó súlya számít.
        A küszöbök nyilvános erőszint-táblázatok (pl. strengthlevel.com, Jeff Nippard szintjei) alapján készült becslések, tájékoztató jellegűek.
      </p>
    </div>
  )
}

function LevelChip({ level }: { level: number }) {
  const i = Math.min(4, Math.max(0, level))
  const l = LEVELS[i]
  return (
    <span className="flex items-center gap-1 rounded-full border border-line-2 px-2 py-0.5 text-xs">
      <svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="7" fill={l.color} /><text x="7" y="10" textAnchor="middle" fontSize="9" fontWeight="700" fill="#000">{i + 1}</text></svg>{l.name}
    </span>
  )
}
