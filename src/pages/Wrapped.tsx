/**
 * SportSörKör Wrapped: az év történetként, diáról diára (koppintásra lapoz, magától is halad).
 */
import { ChevronLeft, Pause, Play, RotateCcw, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { fetchFinishedSessions } from '../lib/api'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'
import { buildWrapped, kmCompare, tonneCompare, type Wrapped as W } from '../lib/wrapped'

const SLIDE_MS = 7000
const hu = (n: number, d = 0) => n.toLocaleString('hu-HU', { maximumFractionDigits: d })

/** Szám felpörgetése 0-ról (diaváltáskor újraindul). */
function Count({ to, d = 0, ms = 1400 }: { to: number; d?: number; ms?: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms)
      setV(to * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return <>{hu(v, d)}</>
}

const BG = [
  'from-fuchsia-600 via-purple-700 to-indigo-900',
  'from-emerald-500 via-teal-700 to-slate-900',
  'from-orange-500 via-rose-600 to-purple-900',
  'from-sky-500 via-blue-700 to-indigo-950',
  'from-lime-500 via-emerald-700 to-teal-900',
  'from-amber-400 via-orange-600 to-red-900',
  'from-pink-500 via-fuchsia-700 to-violet-950',
  'from-cyan-400 via-sky-700 to-slate-900',
  'from-amber-500 via-orange-600 to-rose-800',
  'from-violet-500 via-indigo-700 to-black',
]

function Big({ children }: { children: ReactNode }) {
  return <div className="wr-pop text-7xl font-black leading-none tracking-tight drop-shadow-lg">{children}</div>
}
function Kicker({ children }: { children: ReactNode }) {
  return <div className="wr-up mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-white/70">{children}</div>
}
function Line({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return <p className="wr-up mt-4 text-xl font-semibold leading-snug text-white/90" style={{ animationDelay: `${delay}ms` }}>{children}</p>
}

function slides(w: W, name: string): ReactNode[] {
  const out: ReactNode[] = []
  out.push(
    <>
      <Kicker>SportSörKör Wrapped</Kicker>
      <div className="wr-pop text-6xl font-black leading-[0.95]">{w.year}<br />a te éved,<br />{name}!</div>
      <Line delay={500}>Lássuk, mit hoztál ki belőle. 💪</Line>
    </>,
  )
  if (!w.workouts) {
    out.push(<><Kicker>Hmm…</Kicker><Big>0</Big><Line>Idén még nem rögzítettél edzést. Jövőre itt a te történeted lesz!</Line></>)
    return out
  }
  out.push(
    <>
      <Kicker>Ennyiszer jöttél el</Kicker>
      <Big><Count to={w.workouts} /></Big>
      <Line delay={400}>edzés, összesen <b><Count to={w.hours} /> óra</b>.</Line>
      <Line delay={900}>Az évből <b>{w.activeDays} napon</b> mozogtál.</Line>
    </>,
  )
  if (w.tonnes > 0.5) out.push(
    <>
      <Kicker>Megmozgatott súly</Kicker>
      <Big><Count to={w.tonnes} d={1} /> t</Big>
      <Line delay={400}>…{tonneCompare(w.tonnes)}.</Line>
      <Line delay={900}><Count to={w.sets} /> munkasorozat, <Count to={w.reps} /> ismétlés.</Line>
    </>,
  )
  if (w.km > 0) out.push(
    <>
      <Kicker>Lefutott kilométerek</Kicker>
      <Big><Count to={w.km} d={1} /> km</Big>
      <Line delay={400}>{w.runs} futásból, {kmCompare(w.km)}.</Line>
      {w.longestRunKm > 0 && <Line delay={900}>A leghosszabb: <b>{hu(w.longestRunKm, 1)} km</b>.</Line>}
    </>,
  )
  if (w.topExercises.length) out.push(
    <>
      <Kicker>A kedvenceid</Kicker>
      <ol className="space-y-3">
        {w.topExercises.map((e, i) => (
          <li key={e.name} className="wr-up flex items-baseline gap-3" style={{ animationDelay: `${150 * i}ms` }}>
            <span className="w-8 text-4xl font-black text-white/50">{i + 1}</span>
            <span className={`flex-1 font-bold ${i === 0 ? 'text-3xl' : 'text-xl'}`}>{e.name}</span>
            <span className="text-sm text-white/70">{e.sets} sor.</span>
          </li>
        ))}
      </ol>
      <Line delay={900}>A(z) {w.topExercises[0].name} volt az örök szerelem.</Line>
    </>,
  )
  if (w.bestGain || w.heaviest) out.push(
    <>
      <Kicker>Erősebb lettél</Kicker>
      {w.bestGain ? (
        <>
          <Big>+{w.bestGain.pct}%</Big>
          <Line delay={400}>{w.bestGain.name}: becsült maximum <b>{w.bestGain.from} → {w.bestGain.to} kg</b>.</Line>
        </>
      ) : <Big>{hu(w.heaviest!.kg, 1)} kg</Big>}
      {w.heaviest && <Line delay={900}>Az év legnagyobb súlya: <b>{hu(w.heaviest.kg, 1)} kg</b> ({w.heaviest.name}).</Line>}
    </>,
  )
  if (w.timeType) out.push(
    <>
      <Kicker>A szokásaid</Kicker>
      <div className="wr-pop text-5xl font-black leading-tight">{w.timeType.label}</div>
      <Line delay={400}>{w.timeType.text}</Line>
      {w.favDay && <Line delay={900}>Kedvenc napod: <b>{w.favDay}</b>{w.bestMonth ? <>, a legerősebb hónapod: <b>{w.bestMonth.name}</b> ({w.bestMonth.workouts} edzés)</> : null}.</Line>}
    </>,
  )
  if (w.longestStreakWeeks >= 2) out.push(
    <>
      <Kicker>Leghosszabb sorozat</Kicker>
      <Big><Count to={w.longestStreakWeeks} /> hét</Big>
      <Line delay={400}>egymás után, kihagyás nélkül. 🔥</Line>
    </>,
  )
  out.push(
    <>
      <Kicker>A csapat</Kicker>
      <div className="wr-pop mb-4 text-4xl font-black">{w.team.rank}. hely</div>
      <ol className="space-y-2">
        {w.team.leaderboard.map((m, i) => (
          <li key={m.name} className={`wr-up flex items-center gap-3 rounded-2xl px-3 py-2 ${m.me ? 'bg-white/20' : 'bg-black/20'}`} style={{ animationDelay: `${120 * i}ms` }}>
            <span className="w-5 text-lg font-black text-white/60">{i + 1}</span>
            <span className="h-3 w-3 rounded-full" style={{ background: m.color }} />
            <span className="flex-1 font-semibold">{m.name}</span>
            <span className="font-bold">{m.workouts}</span>
          </li>
        ))}
      </ol>
      <Line delay={800}>Együtt: <b>{w.team.totalWorkouts} edzés</b>, <b>{hu(w.team.totalTonnes, 1)} t</b>{w.team.totalKm ? <>, <b>{w.team.totalKm} km</b></> : null}. 🍻</Line>
    </>,
  )
  out.push(
    <>
      <Kicker>A te edzős személyiséged</Kicker>
      <div className="wr-pop text-6xl font-black leading-[0.95]">{w.personality.title}</div>
      <Line delay={500}>{w.personality.text}</Line>
    </>,
  )
  out.push(<Summary w={w} name={name} />)
  return out
}

function Summary({ w, name }: { w: W; name: string }) {
  const tiles: [string, string][] = [
    ['edzés', hu(w.workouts)], ['óra', hu(w.hours)], ...(w.tonnes > 0.5 ? [['tonna', hu(w.tonnes, 1)] as [string, string]] : []),
    ...(w.km > 0 ? [['km futás', hu(w.km, 1)] as [string, string]] : []), ['hét sorozat', hu(w.longestStreakWeeks)], ['hely a csapatban', `${w.team.rank}.`],
  ]
  return (
    <div className="wr-pop rounded-3xl border border-white/20 bg-black/30 p-5 backdrop-blur">
      <div className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">SportSörKör Wrapped {w.year}</div>
      <div className="mt-1 text-3xl font-black">{name}</div>
      <div className="text-lg font-bold text-amber-300">{w.personality.title}</div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {tiles.map(([l, v]) => (
          <div key={l} className="rounded-2xl bg-white/10 p-3"><div className="text-3xl font-black">{v}</div><div className="text-xs text-white/70">{l}</div></div>
        ))}
      </div>
      {w.topExercises[0] && <div className="mt-3 text-sm text-white/80">Kedvenc: <b>{w.topExercises[0].name}</b>{w.bestGain ? <> · Legnagyobb fejlődés: <b>{w.bestGain.name} +{w.bestGain.pct}%</b></> : null}</div>}
      <div className="mt-3 text-[11px] text-white/50">Készíts róla képernyőképet, és küldd el a csapatnak!</div>
    </div>
  )
}

export default function Wrapped() {
  const { year: y } = useParams()
  const year = Number(y) || new Date().getFullYear()
  const { me, members, exerciseById } = useApp()
  const nav = useNavigate()
  const [all, setAll] = useState<SessionFull[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const started = useRef(Date.now())
  const [, force] = useState(0)

  useEffect(() => { fetchFinishedSessions({ limit: 5000 }).then(setAll).catch((e) => setErr(e.message)) }, [])
  const w = useMemo(() => (all ? buildWrapped(all, me!, members, exerciseById, year) : null), [all, me, members, exerciseById, year])
  const list = useMemo(() => (w ? slides(w, me!.name) : []), [w, me])
  const last = list.length - 1

  // automatikus lapozás + folyamatjelző
  useEffect(() => {
    started.current = Date.now()
    if (paused || i >= last) return
    const t = setInterval(() => {
      if (Date.now() - started.current >= SLIDE_MS) setI((x) => Math.min(last, x + 1))
      else force((n) => n + 1)
    }, 100)
    return () => clearInterval(t)
  }, [i, paused, last])

  if (err) return <p className="p-6 text-red-400">{err}</p>
  if (!w) return <div className="flex min-h-dvh items-center justify-center bg-black text-zinc-400">Összeállítjuk az évedet…</div>

  const progress = paused || i >= last ? (i >= last ? 1 : 0) : Math.min(1, (Date.now() - started.current) / SLIDE_MS)
  const go = (d: number) => setI((x) => Math.max(0, Math.min(last, x + d)))

  return (
    <div className={`fixed inset-0 z-50 flex flex-col bg-gradient-to-br text-white transition-colors duration-700 ${BG[i % BG.length]}`}>
      <div className="wr-blob pointer-events-none absolute -left-20 top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
      <div className="wr-blob2 pointer-events-none absolute -right-16 bottom-24 h-80 w-80 rounded-full bg-black/20 blur-3xl" />
      <div className="relative z-10 flex gap-1 px-3" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 10px)' }}>
        {list.map((_, k) => (
          <div key={k} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
            <div className="h-full bg-white" style={{ width: `${k < i ? 100 : k === i ? progress * 100 : 0}%` }} />
          </div>
        ))}
      </div>
      <div className="relative z-10 flex items-center justify-between px-2 pt-2">
        <button className="icon-btn text-white/80" onClick={() => go(-1)} aria-label="Előző"><ChevronLeft size={22} /></button>
        <div className="flex gap-1">
          <button className="icon-btn text-white/80" onClick={() => setPaused(!paused)} aria-label={paused ? 'Lejátszás' : 'Szünet'}>{paused ? <Play size={20} /> : <Pause size={20} />}</button>
          <button className="icon-btn text-white/80" onClick={() => nav(-1)} aria-label="Bezárás"><X size={22} /></button>
        </div>
      </div>
      <div className="relative z-10 flex flex-1 select-none" onClick={(e) => {
        const x = e.clientX / window.innerWidth
        go(x < 0.3 ? -1 : 1)
      }}>
        <div key={i} className="mx-auto flex w-full max-w-md flex-col justify-center px-7 pb-16">{list[i]}</div>
      </div>
      {i >= last && (
        <div className="relative z-10 flex gap-2 px-6" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
          <button className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white/20 py-3 font-semibold" onClick={() => setI(0)}><RotateCcw size={18} /> Újra</button>
          <button className="flex flex-1 items-center justify-center rounded-2xl bg-white py-3 font-semibold text-black" onClick={() => nav(-1)}>Kész</button>
        </div>
      )}
    </div>
  )
}
