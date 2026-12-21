/**
 * Hőtérkép-naptár (GitHub-stílus) az edzésnapokról, és kétfős, fej-fej melletti összehasonlítás.
 */
import { Swords } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { e1rm, workSets } from '../lib/format'
import { sessionKm, sessionVolume } from '../lib/stats'
import { useApp } from '../lib/store'
import type { Exercise, Member, SessionFull } from '../lib/types'

const DAY = 864e5
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const mondayOf = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
const minutesOf = (s: SessionFull) => s.finished_at ? Math.max(0, (Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000) : 0

/** Edzésnapok hőtérképe: oszlop = hét, sor = a hét napja, szín = aznapi edzésidő. */
export function Heatmap({ sessions, member, weeks = 26, title }: { sessions: SessionFull[]; member: Member; weeks?: number; title?: string }) {
  const { days, start, total, activeDays, best } = useMemo(() => {
    const start = new Date(mondayOf(new Date()).getTime() - (weeks - 1) * 7 * DAY)
    const days = new Map<string, { min: number; n: number }>()
    for (const s of sessions) {
      if (s.member_id !== member.id || !s.finished_at) continue
      const t = Date.parse(s.started_at)
      if (t < start.getTime()) continue
      const k = ymd(new Date(t))
      const cur = days.get(k) ?? { min: 0, n: 0 }
      days.set(k, { min: cur.min + Math.min(240, minutesOf(s)), n: cur.n + 1 })
    }
    // leghosszabb sorozat egymást követő edzésnapokból (pihenőnap megszakítja)
    let best = 0, run = 0
    for (let i = 0; i < weeks * 7; i++) {
      const d = new Date(start.getTime() + i * DAY)
      if (d > new Date()) break
      if (days.has(ymd(d))) { run++; best = Math.max(best, run) } else run = 0
    }
    return { days, start, total: [...days.values()].reduce((a, x) => a + x.n, 0), activeDays: days.size, best }
  }, [sessions, member, weeks])

  const level = (min: number) => (min <= 0 ? 0 : min < 30 ? 1 : min < 55 ? 2 : min < 85 ? 3 : 4)
  const shade = ['rgba(255,255,255,0.05)', `${member.color}55`, `${member.color}88`, `${member.color}bb`, member.color]
  const today = ymd(new Date())
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => new Date(start.getTime() + (w * 7 + d) * DAY)))
  // hónapnév az első teljes heténél, és ha nem fér el (2 oszlopon belül jön a következő), kimarad
  const months = cols.map((c, i) => {
    const m = c[0].getMonth()
    if (i > 0 && m === cols[i - 1][0].getMonth()) return ''
    if (cols.slice(i + 1, i + 3).some((x) => x[0].getMonth() !== m)) return ''
    return c[0].toLocaleDateString('hu-HU', { month: 'short' }).replace('.', '')
  })
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => { if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth }, [])

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline gap-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: member.color }} />
        <span className="flex-1 text-sm font-semibold">{title ?? member.name}</span>
        <span className="text-xs text-zinc-500">{total} edzés · {activeDays} nap · leghosszabb sorozat {best} nap</span>
      </div>
      <div ref={scroller} className="overflow-x-auto">
        <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `14px repeat(${weeks}, 11px)` }}>
          <span className="sticky left-0 z-10 bg-panel" />
          {months.map((m, i) => <span key={i} className="h-3 overflow-visible whitespace-nowrap text-[9px] leading-3 text-zinc-500">{m}</span>)}
          {['H', '', 'Sze', '', 'P', '', 'V'].map((l, d) => (
            <Fragment key={d}>
              <span className="sticky left-0 z-10 bg-panel text-[9px] leading-[11px] text-zinc-600">{l}</span>
              {cols.map((c, w) => {
                const date = c[d]
                const k = ymd(date)
                const x = days.get(k)
                const future = k > today
                return <span key={`${w}-${d}`} title={x ? `${date.toLocaleDateString('hu-HU')}: ${x.n} edzés, ${Math.round(x.min)} perc` : date.toLocaleDateString('hu-HU')}
                  className={`h-[11px] w-[11px] rounded-[3px] ${k === today ? 'ring-1 ring-white/60' : ''}`}
                  style={{ background: future ? 'transparent' : shade[level(x?.min ?? 0)] }} />
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-end gap-1 text-[10px] text-zinc-500">
        kevés {shade.map((c, i) => <span key={i} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />)} sok
      </div>
    </div>
  )
}

interface Side { member: Member; sessions: SessionFull[] }
function summary(side: Side, exById: (id: string) => Exercise | undefined) {
  const s = side.sessions
  const weeks = new Set(s.map((x) => ymd(mondayOf(new Date(x.started_at)))))
  return {
    count: s.length,
    minutes: s.reduce((a, x) => a + minutesOf(x), 0),
    volume: s.reduce((a, x) => a + sessionVolume(x), 0),
    km: s.reduce((a, x) => a + sessionKm(exById)(x), 0),
    sets: s.reduce((a, x) => a + x.session_exercises.reduce((b, se) => b + workSets(se.sets).length, 0), 0),
    activeWeeks: weeks.size,
  }
}
function bestE1rm(sessions: SessionFull[], exId: string) {
  let best = 0
  for (const s of sessions) for (const se of s.session_exercises) if (se.exercise_id === exId)
    for (const x of workSets(se.sets)) best = Math.max(best, e1rm(x.weight_kg, x.reps) ?? 0)
  return best
}

const PERIODS = [{ w: 4, l: '4 hét' }, { w: 12, l: '12 hét' }, { w: 52, l: '1 év' }]
const n1 = (v: number, d = 1) => v.toLocaleString('hu-HU', { maximumFractionDigits: d })

/** Fej-fej mellett: két ember számai egymással szemben, a jobb kiemelve, a végén pontozás. */
export function HeadToHead({ sessions }: { sessions: SessionFull[] }) {
  const { me, members, exerciseById } = useApp()
  const [aId, setA] = useState(me!.id)
  const [bId, setB] = useState(members.find((m) => m.id !== me!.id)?.id ?? me!.id)
  const [weeks, setWeeks] = useState(12)
  const [rel, setRel] = useState(false)
  const a = members.find((m) => m.id === aId)!
  const b = members.find((m) => m.id === bId) ?? a
  const from = Date.now() - weeks * 7 * DAY
  const sideOf = (m: Member): Side => ({ member: m, sessions: sessions.filter((s) => s.member_id === m.id && s.finished_at && Date.parse(s.started_at) >= from) })
  const A = sideOf(a), B = sideOf(b)
  const sa = summary(A, exerciseById), sb = summary(B, exerciseById)

  // közös erőgyakorlatok: amit mindketten csináltak (a teljes előzményből), gyakoriság szerint
  const common = useMemo(() => {
    const cnt = (id: string) => {
      const m = new Map<string, number>()
      for (const s of sessions) if (s.member_id === id) for (const se of s.session_exercises) m.set(se.exercise_id, (m.get(se.exercise_id) ?? 0) + 1)
      return m
    }
    const ca = cnt(a.id), cb = cnt(b.id)
    return [...ca.keys()].filter((id) => cb.has(id) && exerciseById(id)?.tracking_type === 'weight_reps')
      .sort((x, y) => (ca.get(y)! + cb.get(y)!) - (ca.get(x)! + cb.get(x)!)).slice(0, 6)
      .map((id) => ({ ex: exerciseById(id)!, a: bestE1rm(sessions.filter((s) => s.member_id === a.id), id), b: bestE1rm(sessions.filter((s) => s.member_id === b.id), id) }))
      .filter((x) => x.a > 0 && x.b > 0)
  }, [sessions, a, b, exerciseById])

  const bwA = Number(a.body_weight_kg) || null, bwB = Number(b.body_weight_kg) || null
  const relOk = rel && bwA && bwB
  const rows: { label: string; a: number; b: number; fmt: (v: number) => string; hide?: boolean }[] = [
    { label: 'Edzés', a: sa.count, b: sb.count, fmt: (v) => String(v) },
    { label: 'Edzésidő', a: sa.minutes, b: sb.minutes, fmt: (v) => `${n1(v / 60)} óra` },
    { label: 'Aktív hét', a: sa.activeWeeks, b: sb.activeWeeks, fmt: (v) => `${v}/${weeks}` },
    { label: 'Munkasorozat', a: sa.sets, b: sb.sets, fmt: (v) => String(v) },
    { label: 'Megmozgatott súly', a: sa.volume, b: sb.volume, fmt: (v) => `${n1(v / 1000)} t`, hide: !sa.volume && !sb.volume },
    { label: 'Futás / kardió', a: sa.km, b: sb.km, fmt: (v) => `${n1(v)} km`, hide: !sa.km && !sb.km },
    ...common.map((c) => ({
      label: c.ex.name,
      a: relOk ? c.a / bwA! : c.a, b: relOk ? c.b / bwB! : c.b,
      fmt: (v: number) => (relOk ? `${n1(v, 2)}×` : `${n1(Math.round(v * 2) / 2)} kg`),
    })),
  ]
  const shown = rows.filter((r) => !r.hide)
  const score = shown.reduce((acc, r) => [acc[0] + (r.a > r.b ? 1 : 0), acc[1] + (r.b > r.a ? 1 : 0)], [0, 0])

  const Pick = ({ value, onChange, other }: { value: string; onChange: (id: string) => void; other: string }) => (
    <div className="flex flex-wrap gap-1">
      {members.filter((m) => m.id !== other).map((m) => (
        <button key={m.id} className={`${value === m.id ? 'chip-on' : 'chip'} flex items-center gap-1 px-2 py-1 text-xs`} onClick={() => onChange(m.id)}>
          <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />{m.name}
        </button>
      ))}
    </div>
  )

  return (
    <div className="space-y-3 p-3">
      <section className="card space-y-3">
        <h2 className="flex items-center gap-2 font-semibold"><Swords size={18} className="text-accent" /> Párbaj</h2>
        <div className="grid grid-cols-2 gap-3">
          <Pick value={aId} onChange={setA} other={bId} />
          <div className="flex justify-end"><Pick value={bId} onChange={setB} other={aId} /></div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PERIODS.map((p) => <button key={p.w} className={`${weeks === p.w ? 'chip-on' : 'chip'} text-xs`} onClick={() => setWeeks(p.w)}>{p.l}</button>)}
          <button className={`${rel ? 'chip-on' : 'chip'} ml-auto text-xs`} onClick={() => setRel(!rel)} disabled={!bwA || !bwB}
            title={!bwA || !bwB ? 'Mindkettőtöknek kell testsúly a Profilban' : undefined}>Testsúlyhoz mérve</button>
        </div>

        <div className="flex items-center rounded-2xl bg-panel-2 px-3 py-3">
          <div className="flex-1 text-center">
            <div className="text-sm font-semibold" style={{ color: a.color }}>{a.name}</div>
            <div className="text-4xl font-black tabular">{score[0]}</div>
          </div>
          <div className="text-xs text-zinc-500">{score[0] === score[1] ? 'döntetlen' : 'pont'}</div>
          <div className="flex-1 text-center">
            <div className="text-sm font-semibold" style={{ color: b.color }}>{b.name}</div>
            <div className="text-4xl font-black tabular">{score[1]}</div>
          </div>
        </div>

        <ul className="space-y-1">
          {shown.map((r, i) => {
            const max = Math.max(r.a, r.b) || 1
            const isEx = i >= shown.length - common.length
            return (
              <li key={r.label} className="space-y-0.5">
                {(i === 0 || (isEx && i === shown.length - common.length)) && (
                  <div className="label pt-2">{isEx ? (relOk ? 'Becsült 1RM testsúlyhoz mérve' : 'Becsült 1RM, közös gyakorlatok') : 'Mennyiség'}</div>
                )}
                <div className="text-center text-[11px] text-zinc-400">{r.label}</div>
                <div className="flex items-center gap-2 text-sm">
                  <span className={`w-16 text-right tabular ${r.a > r.b ? 'font-bold text-white' : 'text-zinc-500'}`}>{r.fmt(r.a)}</span>
                  <div className="flex h-2 flex-1 justify-end overflow-hidden rounded-l-full bg-white/5"><div className="h-2 rounded-l-full" style={{ width: `${(r.a / max) * 100}%`, background: a.color, opacity: r.a >= r.b ? 1 : 0.45 }} /></div>
                  <div className="flex h-2 flex-1 overflow-hidden rounded-r-full bg-white/5"><div className="h-2 rounded-r-full" style={{ width: `${(r.b / max) * 100}%`, background: b.color, opacity: r.b >= r.a ? 1 : 0.45 }} /></div>
                  <span className={`w-16 tabular ${r.b > r.a ? 'font-bold text-white' : 'text-zinc-500'}`}>{r.fmt(r.b)}</span>
                </div>
              </li>
            )
          })}
        </ul>
        {common.length === 0 && <p className="text-xs text-zinc-500">Még nincs olyan súlyos gyakorlat, amit mindketten csináltatok, ezért erőben nem tudunk összemérni.</p>}
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">Edzésnapok</h2>
        <Heatmap sessions={sessions} member={a} />
        {b.id !== a.id && <Heatmap sessions={sessions} member={b} />}
      </section>
    </div>
  )
}
