/**
 * Futás: heti km cél, tempó-összesítő és gyors rögzítés GPS nélkül.
 */
import { Footprints, Plus, Target } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fmtDuration, parseDuration, parseNum, weekKey } from '../lib/format'
import { useApp } from '../lib/store'
import type { Exercise, SessionFull } from '../lib/types'
import { logQuickSession } from '../lib/workout'
import { toast, useBackToClose } from './Dialogs'

export interface Run { session: SessionFull; distanceM: number; durationS: number | null; date: string }

/** Egy tag távos (futás, kardió) sorozatai, edzésenként összevonva. */
export function runsOf(sessions: SessionFull[], memberId: string, exById: (id: string) => Exercise | undefined): Run[] {
  const out: Run[] = []
  for (const s of sessions) {
    if (s.member_id !== memberId) continue
    let dist = 0
    let dur = 0
    let durKnown = true
    for (const se of s.session_exercises) {
      if (exById(se.exercise_id)?.tracking_type !== 'distance_time') continue
      for (const x of se.sets) {
        if (!x.done || !x.distance_m) continue
        dist += Number(x.distance_m)
        if (x.duration_s) dur += Number(x.duration_s)
        else durKnown = false
      }
    }
    if (dist > 0) out.push({ session: s, distanceM: dist, durationS: durKnown && dur > 0 ? dur : null, date: s.started_at })
  }
  return out
}

export const paceText = (distanceM: number, durationS: number | null) =>
  durationS && distanceM ? `${fmtDuration(durationS / (distanceM / 1000))} /km` : '–'

const km = (m: number) => (m / 1000).toLocaleString('hu-HU', { maximumFractionDigits: 1 })

/** Heti km cél haladás (csík). */
export function GoalBar({ doneM, goalKm, color }: { doneM: number; goalKm: number; color?: string }) {
  const pct = Math.min(100, (doneM / 1000 / goalKm) * 100)
  return (
    <div>
      <div className="flex justify-between text-xs text-zinc-400"><span>{km(doneM)} / {goalKm.toLocaleString('hu-HU')} km</span>{pct >= 100 && <span className="text-accent">Cél teljesítve</span>}</div>
      <div className="mt-1 h-1.5 rounded-full bg-white/5"><div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: color ?? '#34d399' }} /></div>
    </div>
  )
}

/** Statisztika: a futás összesítője a kiválasztott időszakra. */
export function RunCard({ sessions, periodStart }: { sessions: SessionFull[]; periodStart: string }) {
  const { me, exerciseById } = useApp()
  const [logging, setLogging] = useState(false)
  const nav = useNavigate()
  const all = useMemo(() => runsOf(sessions, me!.id, exerciseById), [sessions, me, exerciseById])
  const period = all.filter((r) => weekKey(r.date) >= periodStart)
  const thisWeek = all.filter((r) => weekKey(r.date) === weekKey(new Date())).reduce((a, r) => a + r.distanceM, 0)
  const timed = period.filter((r) => r.durationS)
  const avg = timed.length ? paceText(timed.reduce((a, r) => a + r.distanceM, 0), timed.reduce((a, r) => a + (r.durationS ?? 0), 0)) : '–'
  const longest = period.reduce<Run | null>((b, r) => (!b || r.distanceM > b.distanceM ? r : b), null)
  const fastest = timed.filter((r) => r.distanceM >= 3000).reduce<Run | null>((b, r) => (!b || r.durationS! / r.distanceM < b.durationS! / b.distanceM ? r : b), null)
  const goal = Number(me!.weekly_km_goal) || 0

  return (
    <section className="card space-y-3 p-3">
      <div className="flex items-center gap-2">
        <Footprints size={18} className="text-accent" />
        <h2 className="flex-1 font-semibold">Futás</h2>
        <button className="chip flex items-center gap-1 text-xs" onClick={() => setLogging(true)}><Plus size={13} /> Gyors rögzítés</button>
      </div>
      {goal > 0
        ? <GoalBar doneM={thisWeek} goalKm={goal} />
        : <button className="flex items-center gap-2 text-xs text-zinc-400" onClick={() => nav('/profile')}><Target size={14} /> Heti km célt a Profilban állíthatsz be.</button>}
      {period.length === 0 ? (
        <p className="text-sm text-zinc-500">Ebben az időszakban nincs rögzített futás.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <Mini label="futás" value={`${period.length} alkalom`} />
          <Mini label="átlagtempó" value={avg} />
          <Mini label="leghosszabb" value={longest ? `${km(longest.distanceM)} km` : '–'} />
          <Mini label="leggyorsabb (3 km+)" value={fastest ? paceText(fastest.distanceM, fastest.durationS) : '–'} />
        </div>
      )}
      {logging && <QuickRunSheet onClose={() => setLogging(false)} />}
    </section>
  )
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-panel-2 px-3 py-2">
      <div className="font-semibold">{value}</div>
      <div className="text-xs text-zinc-500">{label}</div>
    </div>
  )
}

const pad = (n: number) => String(n).padStart(2, '0')
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Futás (vagy más távos kardió) rögzítése utólag, GPS nélkül: táv + idő, a tempót kiszámolja. */
export function QuickRunSheet({ onClose, onSaved }: { onClose: () => void; onSaved?: (id: string) => void }) {
  const { me, exercises } = useApp()
  useBackToClose(onClose)
  const options = exercises.filter((e) => e.tracking_type === 'distance_time')
  const [exId, setExId] = useState(options.find((e) => e.name === 'Futás')?.id ?? options[0]?.id ?? '')
  const now = new Date(Date.now() - 30 * 60_000)
  const [date, setDate] = useState(localDate(now))
  const [time, setTime] = useState(localTime(now))
  const [dist, setDist] = useState('')
  const [dur, setDur] = useState('')
  const distM = parseNum(dist) != null ? Math.round(parseNum(dist)! * 1000) : null
  const durS = parseDuration(dur)
  const ex = options.find((e) => e.id === exId)

  function save() {
    if (!ex) return
    if (!distM || distM <= 0) return toast('Add meg a távot.', { tone: 'error' })
    const startedAt = new Date(`${date}T${time || '12:00'}`)
    if (Number.isNaN(startedAt.getTime()) || startedAt.getTime() > Date.now() + 5 * 60_000) return toast('Az időpont nem lehet a jövőben.', { tone: 'error' })
    const id = logQuickSession(me!.id, ex, { startedAt, distanceM: distM, durationS: durS })
    toast(`${ex.name} elmentve: ${(distM / 1000).toLocaleString('hu-HU')} km${durS ? ` · ${paceText(distM, durS)}` : ''}`, { tone: 'ok' })
    onSaved?.(id)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div className="mx-auto max-h-[90dvh] w-full max-w-xl space-y-3 overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto h-1 w-10 rounded-full bg-zinc-700" />
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Footprints size={18} className="text-accent" /> Futás rögzítése</h2>
        <p className="text-sm text-zinc-500">Utólag, GPS nélkül: elég a táv és az idő, a tempót kiszámoljuk.</p>
        <div className="flex flex-wrap gap-1.5">
          {options.slice(0, 8).map((o) => (
            <button key={o.id} className={`${o.id === exId ? 'chip-on' : 'chip'} text-xs`} onClick={() => setExId(o.id)}>{o.name}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1"><span className="label block">Táv (km)</span>
            <input className="w-full" inputMode="decimal" placeholder="5" value={dist} onChange={(e) => setDist(e.target.value)} autoFocus />
          </label>
          <label className="space-y-1"><span className="label block">Idő (pp:mm vagy ó:pp:mm)</span>
            <input className="w-full" inputMode="text" placeholder="28:30" value={dur} onChange={(e) => setDur(e.target.value)} />
          </label>
          <label className="space-y-1"><span className="label block">Nap</span>
            <input className="w-full" type="date" value={date} max={localDate(new Date())} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="space-y-1"><span className="label block">Kezdés</span>
            <input className="w-full" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>
        <p className="text-sm text-zinc-300">Tempó: <b>{distM && durS ? paceText(distM, durS) : '–'}</b>{distM && durS ? <span className="text-zinc-500"> · {((distM / 1000) / (durS / 3600)).toLocaleString('hu-HU', { maximumFractionDigits: 1 })} km/h</span> : null}</p>
        <button className="btn w-full" onClick={save}>Mentés</button>
        <button className="btn-ghost w-full" onClick={onClose}>Mégse</button>
      </div>
    </div>
  )
}
