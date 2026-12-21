/**
 * Futás: heti km cél, tempó-összesítő és gyors rögzítés GPS nélkül.
 */
import { ChevronDown, FileUp, Footprints, Heart, Pencil, Plus, Target } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { parseActivityFile, SPORT_LABEL, type ImportedRun } from '../lib/activityImport'
import { db } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import { fmtDuration, parseDuration, parseNum, weekKey } from '../lib/format'
import { useApp } from '../lib/store'
import type { Exercise, SessionFull } from '../lib/types'
import { cadence, checkMetrics, intOrNull, maxHrOf, strideM, zoneOf, zones } from '../lib/runMetrics'
import { logQuickSession, saveSessionMetrics, type RunMetrics } from '../lib/workout'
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
  const hrRuns = period.filter((r) => r.session.avg_hr)
  const avgHr = hrRuns.length ? Math.round(hrRuns.reduce((a, r) => a + Number(r.session.avg_hr), 0) / hrRuns.length) : null
  const cads = period.map((r) => cadence(r.session.steps, r.durationS)).filter((x): x is number => x != null)
  const avgCad = cads.length ? Math.round(cads.reduce((a, b) => a + b, 0) / cads.length) : null
  const zone = zoneOf(avgHr, maxHrOf(me))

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
          {avgHr && <Mini label={`átlagpulzus${zone ? ` · ${zone.n}. zóna` : ''}`} value={`${avgHr} bpm`} />}
          {avgCad && <Mini label="lépésfrekvencia" value={`${avgCad} lépés/perc`} />}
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
const SPORT_EXERCISE: Record<string, string[]> = {
  running: ['Futás', 'Futópad'], cycling: ['Kerékpározás (szabadtéri)', 'Szobabicikli'], walking: ['Gyaloglás'], hiking: ['Túrázás', 'Gyaloglás'], swimming: ['Úszás'],
}

export function QuickRunSheet({ onClose, onSaved, initial }: { onClose: () => void; onSaved?: (id: string) => void; initial?: ImportedRun | null }) {
  const { me, exercises } = useApp()
  useBackToClose(onClose)
  const options = exercises.filter((e) => e.tracking_type === 'distance_time')
  const [imported, setImported] = useState<ImportedRun | null>(null)
  const [importing, setImporting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [exId, setExId] = useState(options.find((e) => e.name === 'Futás')?.id ?? options[0]?.id ?? '')
  const now = new Date(Date.now() - 30 * 60_000)
  const [date, setDate] = useState(localDate(now))
  const [time, setTime] = useState(localTime(now))
  const [dist, setDist] = useState('')
  const [dur, setDur] = useState('')
  const [more, setMore] = useState(false)
  const [mv, setMv] = useState({ avg: '', max: '', steps: '', elev: '' })
  const metrics: RunMetrics = { avg_hr: intOrNull(mv.avg), max_hr: intOrNull(mv.max), steps: intOrNull(mv.steps), elevation_m: intOrNull(mv.elev) }
  const distM = parseNum(dist) != null ? Math.round(parseNum(dist)! * 1000) : null
  const durS = parseDuration(dur)
  const ex = options.find((e) => e.id === exId)

  function applyImport(r: ImportedRun) {
    setImported(r)
    setDate(localDate(r.startedAt))
    setTime(localTime(r.startedAt))
    setDist(String(Math.round(r.distanceM / 10) / 100).replace('.', ','))
    setDur(fmtDuration(r.durationS))
    const s = (x: number | null) => (x ? String(x) : '')
    setMv({ avg: s(r.avgHr), max: s(r.maxHr), steps: s(r.steps), elev: s(r.elevationM) })
    setMore(Boolean(r.avgHr || r.steps || r.elevationM))
    const names = SPORT_EXERCISE[r.sport ?? 'running'] ?? []
    const match = names.map((n) => options.find((o) => o.name === n)).find(Boolean)
    if (match) setExId(match.id)
  }
  // megosztásból / fájlból érkezett futás
  useEffect(() => { if (initial) applyImport(initial) }, [initial]) // eslint-disable-line react-hooks/exhaustive-deps

  async function pickFile(f: File | undefined) {
    if (!f) return
    setImporting(true)
    try { applyImport(await parseActivityFile(f)) } catch (e) { toast((e as Error).message, { tone: 'error' }) } finally { setImporting(false) }
    if (fileRef.current) fileRef.current.value = ''
  }

  async function save() {
    if (!ex) return
    if (!distM || distM <= 0) return toast('Add meg a távot.', { tone: 'error' })
    const startedAt = new Date(`${date}T${time || '12:00'}`)
    if (Number.isNaN(startedAt.getTime()) || startedAt.getTime() > Date.now() + 5 * 60_000) return toast('Az időpont nem lehet a jövőben.', { tone: 'error' })
    const bad = checkMetrics(metrics)
    if (bad) return toast(bad, { tone: 'error' })
    if (imported) {
      // ugyanaz a fájl kétszer ne kerüljön be (ha a 014-es SQL még nincs lefuttatva, ezt kihagyjuk)
      const { data } = await db().from('sessions').select('id').eq('external_id', imported.externalId).limit(1)
      if (data?.length) return toast('Ez a futás már be van töltve.', { tone: 'error' })
    }
    const full: RunMetrics = { ...metrics, ...(imported ? { source: 'file', external_id: imported.externalId } : {}) }
    const has = Object.values(full).some((v) => v != null)
    const id = logQuickSession(me!.id, ex, { startedAt, distanceM: distM, durationS: durS, metrics: has ? Object.fromEntries(Object.entries(full).filter(([, v]) => v != null)) : undefined })
    toast(`${ex.name} elmentve: ${(distM / 1000).toLocaleString('hu-HU')} km${durS ? ` · ${paceText(distM, durS)}` : ''}`, { tone: 'ok' })
    onSaved?.(id)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div className="mx-auto max-h-[90dvh] w-full max-w-xl space-y-3 overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto h-1 w-10 rounded-full bg-zinc-700" />
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Footprints size={18} className="text-accent" /> Futás rögzítése</h2>
        <p className="text-sm text-zinc-500">Utólag, GPS nélkül: elég a táv és az idő, a tempót kiszámoljuk. Vagy töltsd be az órád / appod fájlját.</p>
        <input ref={fileRef} type="file" accept=".gpx,.tcx,.fit,application/gpx+xml,application/vnd.garmin.tcx+xml,application/octet-stream" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
        {imported ? (
          <div className="flex items-center gap-2 rounded-xl border border-accent/40 bg-accent/5 px-3 py-2 text-sm">
            <FileUp size={16} className="shrink-0 text-accent" />
            <span className="flex-1">Fájlból ({imported.format.toUpperCase()}{imported.sport && SPORT_LABEL[imported.sport] ? `, ${SPORT_LABEL[imported.sport]}` : ''}) betöltve. Nézd át, és mentsd.</span>
            <button className="text-xs text-zinc-400" onClick={() => fileRef.current?.click()}>Másik</button>
          </div>
        ) : (
          <button className="btn-secondary w-full py-2 text-sm" disabled={importing} onClick={() => fileRef.current?.click()}><FileUp size={16} /> {importing ? 'Beolvasás…' : 'Betöltés fájlból (GPX, TCX, FIT)'}</button>
        )}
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
        <button className="flex w-full items-center gap-2 text-left text-sm text-zinc-300" onClick={() => setMore(!more)}>
          <Heart size={15} className="text-pink-400" /><span className="flex-1">Pulzus, lépésszám, szintemelkedés <span className="text-zinc-500">(nem kötelező)</span></span>
          <ChevronDown size={16} className={`text-zinc-500 transition ${more ? 'rotate-180' : ''}`} />
        </button>
        {more && <MetricFields v={mv} onChange={setMv} durationS={durS} distanceM={distM} />}
        <button className="btn w-full" onClick={save}>Mentés</button>
        <button className="btn-ghost w-full" onClick={onClose}>Mégse</button>
      </div>
    </div>
  )
}

type MV = { avg: string; max: string; steps: string; elev: string }

/** Pulzus / lépés / szintemelkedés mezők, élő zóna- és lépésfrekvencia-kijelzéssel. */
function MetricFields({ v, onChange, durationS, distanceM }: { v: MV; onChange: (v: MV) => void; durationS: number | null; distanceM: number | null }) {
  const { me } = useApp()
  const max = maxHrOf(me)
  const z = zoneOf(intOrNull(v.avg), max)
  const cad = cadence(intOrNull(v.steps), durationS)
  const stride = strideM(intOrNull(v.steps), distanceM)
  const f = (k: keyof MV, label: string, ph: string) => (
    <label className="space-y-1"><span className="label block">{label}</span>
      <input className="w-full" inputMode="numeric" placeholder={ph} value={v[k]} onChange={(e) => onChange({ ...v, [k]: e.target.value })} />
    </label>
  )
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {f('avg', 'Átlagpulzus (bpm)', '150')}
        {f('max', 'Max. pulzus (bpm)', '172')}
        {f('steps', 'Lépésszám', '5200')}
        {f('elev', 'Szintemelkedés (m)', '40')}
      </div>
      {(z || cad) && (
        <div className="flex flex-wrap gap-1.5 text-xs">
          {z && <span className="rounded-full border px-2 py-0.5" style={{ borderColor: `${z.color}66`, color: z.color }}>{z.n}. zóna · {z.label}</span>}
          {cad && <span className="rounded-full border border-line-2 px-2 py-0.5 text-zinc-300">{cad} lépés/perc{stride ? ` · ${stride.toLocaleString('hu-HU')} m lépéshossz` : ''}</span>}
        </div>
      )}
      <p className="text-[11px] text-zinc-500">
        Az órádról vagy a telefonos appból (Samsung Health, Apple Fitness, Strava) írd át.{max ? ` A zónákat a becsült ${max} bpm max. pulzusodhoz mérjük.` : ' A zónákhoz add meg a születési évedet a Profilban.'}
      </p>
    </div>
  )
}

/** Futásadatok egy edzésnél: pulzus és zóna, lépésszám, lépésfrekvencia, szintemelkedés; a sajátnál szerkeszthető. */
export function RunMetricsCard({ session, distanceM, durationS, mine }: { session: SessionFull; distanceM: number; durationS: number | null; mine: boolean }) {
  const { memberById } = useApp()
  const [m, setM] = useState<RunMetrics>({ avg_hr: session.avg_hr, max_hr: session.max_hr, steps: session.steps, elevation_m: session.elevation_m })
  const [edit, setEdit] = useState(false)
  const [mv, setMv] = useState<MV>({ avg: '', max: '', steps: '', elev: '' })
  const max = maxHrOf(memberById(session.member_id))
  const z = zoneOf(m.avg_hr, max)
  const cad = cadence(m.steps, durationS)
  const stride = strideM(m.steps, distanceM)
  const has = m.avg_hr || m.max_hr || m.steps || m.elevation_m
  if (!has && !mine) return null

  function open() {
    const s = (x: number | null | undefined) => (x ? String(x) : '')
    setMv({ avg: s(m.avg_hr), max: s(m.max_hr), steps: s(m.steps), elev: s(m.elevation_m) })
    setEdit(true)
  }
  function save() {
    const next: RunMetrics = { avg_hr: intOrNull(mv.avg), max_hr: intOrNull(mv.max), steps: intOrNull(mv.steps), elevation_m: intOrNull(mv.elev) }
    const bad = checkMetrics(next)
    if (bad) return toast(bad, { tone: 'error' })
    saveSessionMetrics(session.id, next)
    setM(next)
    setEdit(false)
    toast('Futásadatok elmentve.', { tone: 'ok' })
  }

  return (
    <section className="card space-y-2">
      <div className="flex items-center gap-2">
        <Heart size={16} className="text-pink-400" />
        <h2 className="flex-1 font-semibold">Futásadatok</h2>
        {mine && !edit && <button className="chip flex items-center gap-1 text-xs" onClick={open}>{has ? <><Pencil size={12} /> Szerkesztés</> : <><Plus size={12} /> Pulzus, lépés</>}</button>}
        {session.source && session.source !== 'manual' && <span className="text-[11px] text-zinc-500">{session.source === 'strava' ? 'Stravából' : 'fájlból'}</span>}
      </div>
      {edit ? (
        <>
          <MetricFields v={mv} onChange={setMv} durationS={durationS} distanceM={distanceM} />
          <div className="flex gap-2"><button className="btn flex-1 py-2" onClick={save}>Mentés</button><button className="btn-ghost flex-1 py-2" onClick={() => setEdit(false)}>Mégse</button></div>
        </>
      ) : has ? (
        <>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {m.avg_hr ? <Mini label="átlagpulzus" value={`${m.avg_hr} bpm`} /> : null}
            {m.max_hr ? <Mini label="max. pulzus" value={`${m.max_hr} bpm`} /> : null}
            {m.steps ? <Mini label="lépés" value={m.steps.toLocaleString('hu-HU')} /> : null}
            {cad ? <Mini label="lépésfrekvencia" value={`${cad} /perc`} /> : null}
            {stride ? <Mini label="lépéshossz" value={`${stride.toLocaleString('hu-HU')} m`} /> : null}
            {m.elevation_m ? <Mini label="szintemelkedés" value={`${m.elevation_m} m`} /> : null}
          </div>
          {z && max && <ZoneBar avg={m.avg_hr!} max={max} />}
        </>
      ) : (
        <p className="text-sm text-zinc-500">Ha volt órád vagy a telefonod mérte, add hozzá a pulzust és a lépésszámot: így látod a zónádat és a lépésfrekvenciádat.</p>
      )}
    </section>
  )
}

/** Az 5 pulzuszóna egy csíkon, a futás átlagpulzusának helyével. */
function ZoneBar({ avg, max }: { avg: number; max: number }) {
  const zs = zones(max)
  const lo = zs[0].from
  const pos = Math.max(0, Math.min(100, ((avg - lo) / (max - lo)) * 100))
  const z = zoneOf(avg, max)!
  return (
    <div className="space-y-1">
      <div className="relative flex h-2.5 overflow-hidden rounded-full">
        {zs.map((x) => <div key={x.n} className="flex-1" style={{ background: `${x.color}${x.n === z.n ? '' : '55'}` }} />)}
        <div className="absolute inset-y-[-2px] w-1 -translate-x-1/2 rounded-full bg-white" style={{ left: `${pos}%` }} />
      </div>
      <p className="text-xs" style={{ color: z.color }}>{z.n}. zóna · {z.label} <span className="text-zinc-500">– {z.hint} ({z.from}–{z.to} bpm)</span></p>
    </div>
  )
}


/** Más appból megosztott futásfájl átvétele (a service worker teszi a cache-be). */
export function ImportRunPage() {
  const nav = useNavigate()
  const [run, setRun] = useState<ImportedRun | null | undefined>(undefined)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    (async () => {
      try {
        const cache = await caches.open('shared-run')
        const res = await cache.match('/shared-run-file')
        if (!res) { setErr('Nem érkezett fájl. Válaszd ki kézzel a Futás rögzítése ablakban.'); setRun(null); return }
        const name = decodeURIComponent(res.headers.get('x-file-name') ?? '')
        const blob = Object.assign(await res.blob(), { name })
        await cache.delete('/shared-run-file')
        setRun(await parseActivityFile(blob))
      } catch (e) {
        setErr((e as Error).message)
        setRun(null)
      }
    })()
  }, [])
  if (run === undefined) return <p className="p-6 text-zinc-500">Futás beolvasása…</p>
  return (
    <div className="space-y-3 p-4">
      {err && <p className="card p-3 text-sm text-red-300">{err}</p>}
      <QuickRunSheet initial={run} onClose={() => nav('/', { replace: true })} onSaved={(id) => setTimeout(() => nav(`/session/${id}`, { replace: true }), 300)} />
    </div>
  )
}
