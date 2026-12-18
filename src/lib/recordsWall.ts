/**
 * Rekordok fala: gyakorlatonkénti egyéni csúcsok, a fejlődés idővonala (alkalmanként a
 * legjobb érték) és a csapat friss rekordjai. A fő mérőszám a gyakorlat típusától függ:
 * súly × ismétlés → becsült 1RM (Epley, 12 ismétlésig), csak ismétlés → max ismétlés,
 * táv + idő → leghosszabb táv, csak idő → leghosszabb idő.
 */
import { e1rmCapped, fmtDuration, fmtKg, fmtKm, pace, workSets } from './format'
import type { Exercise, SessionFull, WorkoutSet } from './types'

type ExById = (id: string) => Exercise | undefined

export interface Point { date: string; sessionId: string; value: number; pr: boolean }

export interface ExerciseRecord {
  exercise: Exercise
  /** fő mérőszám csúcsa */
  best: number
  bestText: string
  bestDate: string
  bestSessionId: string
  /** másodlagos csúcsok szövegesen (pl. max súly, legjobb tempó) */
  extras: { label: string; value: string }[]
  points: Point[]
  /** hányszor javított a csúcson (az első alkalmat nem számítva) */
  prCount: number
  lastPrDate: string | null
  /** a csapatban is ez a legjobb */
  teamBest: boolean
}

export interface RecordEvent { memberId: string; exercise: Exercise; text: string; date: string; sessionId: string; gainPct: number | null }

export const METRIC_NAME: Record<Exercise['tracking_type'], string> = {
  weight_reps: 'Becsült 1RM',
  reps: 'Max ismétlés',
  distance_time: 'Leghosszabb táv',
  time: 'Leghosszabb idő',
}

/** Egy sorozat értéke a fő mérőszám szerint (nagyobb a jobb). */
export function setValue(ex: Exercise, x: WorkoutSet): number | null {
  switch (ex.tracking_type) {
    case 'weight_reps': return e1rmCapped(x.weight_kg, x.reps)
    case 'reps': return x.reps || null
    case 'distance_time': return Number(x.distance_m) || null
    case 'time': return x.duration_s || null
  }
}

export function fmtValue(ex: Exercise, v: number): string {
  switch (ex.tracking_type) {
    case 'weight_reps': return fmtKg(Math.round(v * 10) / 10)
    case 'reps': return `${v} ism.`
    case 'distance_time': return fmtKm(v)
    case 'time': return fmtDuration(v)
  }
}

/** A sorozat rövid leírása a rekordhoz (pl. „100 kg × 5”). */
export function setText(ex: Exercise, x: WorkoutSet): string {
  switch (ex.tracking_type) {
    case 'weight_reps': return `${Number(x.weight_kg).toLocaleString('hu-HU')} kg × ${x.reps}`
    case 'reps': return `${x.reps} ism.${x.weight_kg ? ` +${x.weight_kg} kg` : ''}`
    case 'distance_time': return `${fmtKm(x.distance_m)}${x.duration_s ? ` · ${fmtDuration(x.duration_s)}` : ''}`
    case 'time': return fmtDuration(x.duration_s)
  }
}

/** Alkalmanként a legjobb sorozat egy gyakorlatból. */
function sessionBest(ex: Exercise, sets: WorkoutSet[]): { v: number; set: WorkoutSet } | null {
  let best: { v: number; set: WorkoutSet } | null = null
  for (const x of workSets(sets)) {
    const v = setValue(ex, x)
    if (v != null && v > 0 && (!best || v > best.v)) best = { v, set: x }
  }
  return best
}

const chrono = (sessions: SessionFull[]) => [...sessions].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at))

/** Egy gyakorlat alkalmankénti legjobbjai időrendben (grafikonhoz), a csúcsjavítások megjelölve. */
export function timeline(ex: Exercise, rows: { date: string; sessionId: string; sets: WorkoutSet[] }[]): Point[] {
  const out: Point[] = []
  let top = 0
  const merged = new Map<string, { date: string; sessionId: string; sets: WorkoutSet[] }>()
  for (const r of rows) {
    const m = merged.get(r.sessionId)
    if (m) m.sets = [...m.sets, ...r.sets]
    else merged.set(r.sessionId, { ...r })
  }
  for (const r of [...merged.values()].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))) {
    const b = sessionBest(ex, r.sets)
    if (!b) continue
    const pr = out.length > 0 && b.v > top * 1.0001
    top = Math.max(top, b.v)
    out.push({ date: r.date, sessionId: r.sessionId, value: Math.round(b.v * 10) / 10, pr })
  }
  return out
}

/** A tag összes gyakorlatának csúcsa. */
export function memberRecords(sessions: SessionFull[], memberId: string, exById: ExById): ExerciseRecord[] {
  const byEx = new Map<string, { date: string; sessionId: string; sets: WorkoutSet[] }[]>()
  for (const s of sessions) {
    if (s.member_id !== memberId) continue
    for (const se of s.session_exercises) {
      const list = byEx.get(se.exercise_id) ?? []
      list.push({ date: s.started_at, sessionId: s.id, sets: se.sets })
      byEx.set(se.exercise_id, list)
    }
  }
  const team = teamBests(sessions, exById)
  const out: ExerciseRecord[] = []
  for (const [id, rows] of byEx) {
    const ex = exById(id)
    if (!ex) continue
    let best: { v: number; set: WorkoutSet; date: string; sessionId: string } | null = null
    let maxKg = 0, maxReps = 0, bestPace: number | null = null, total = 0
    for (const r of rows) {
      for (const x of workSets(r.sets)) {
        const v = setValue(ex, x)
        if (v != null && v > 0 && (!best || v > best.v)) best = { v, set: x, date: r.date, sessionId: r.sessionId }
        maxKg = Math.max(maxKg, Number(x.weight_kg) || 0)
        maxReps = Math.max(maxReps, x.reps ?? 0)
        total += Number(x.distance_m) || 0
        if (x.distance_m && x.duration_s && Number(x.distance_m) >= 1000) {
          const p = x.duration_s / (Number(x.distance_m) / 1000)
          if (bestPace == null || p < bestPace) bestPace = p
        }
      }
    }
    if (!best) continue
    const points = timeline(ex, rows)
    const prs = points.filter((p) => p.pr)
    const extras: ExerciseRecord['extras'] = []
    if (ex.tracking_type === 'weight_reps') {
      extras.push({ label: 'Legjobb sorozat', value: setText(ex, best.set) })
      if (maxKg) extras.push({ label: 'Max súly', value: fmtKg(maxKg) })
    }
    if (ex.tracking_type === 'reps' && maxKg) extras.push({ label: 'Max plusz súly', value: fmtKg(maxKg) })
    if (ex.tracking_type === 'distance_time') {
      if (bestPace != null) extras.push({ label: 'Legjobb tempó', value: `${fmtDuration(bestPace)} /km` })
      else if (best.set.duration_s) extras.push({ label: 'Tempó', value: pace(best.set.distance_m, best.set.duration_s) })
      extras.push({ label: 'Összesen', value: fmtKm(total) })
    }
    extras.push({ label: 'Alkalom', value: String(points.length) })
    const t = team.get(id)
    out.push({
      exercise: ex,
      best: best.v,
      bestText: fmtValue(ex, best.v),
      bestDate: best.date,
      bestSessionId: best.sessionId,
      extras,
      points,
      prCount: prs.length,
      lastPrDate: prs.length ? prs[prs.length - 1].date : null,
      teamBest: Boolean(t && t.memberId === memberId && t.count > 1),
    })
  }
  return out.sort((a, b) => Date.parse(b.lastPrDate ?? b.bestDate) - Date.parse(a.lastPrDate ?? a.bestDate))
}

/** Gyakorlatonként a csapat legjobbja (és hányan csinálták). */
function teamBests(sessions: SessionFull[], exById: ExById) {
  const m = new Map<string, { memberId: string; v: number; members: Set<string>; count: number }>()
  for (const s of sessions) for (const se of s.session_exercises) {
    const ex = exById(se.exercise_id)
    const b = ex && sessionBest(ex, se.sets)
    if (!b) continue
    const cur = m.get(se.exercise_id) ?? { memberId: s.member_id, v: 0, members: new Set<string>(), count: 0 }
    cur.members.add(s.member_id)
    cur.count = cur.members.size
    if (b.v > cur.v) { cur.v = b.v; cur.memberId = s.member_id }
    m.set(se.exercise_id, cur)
  }
  return m
}

/** A csapat rekordjai időrendben, a legfrissebb elöl (az első alkalom nem rekord). */
export function recordEvents(sessions: SessionFull[], exById: ExById, sinceMs = 0): RecordEvent[] {
  const top = new Map<string, number>() // member|exercise -> eddigi csúcs
  const out: RecordEvent[] = []
  for (const s of chrono(sessions)) {
    // egy edzésen belül gyakorlatonként a legjobb (ha kétszer szerepel, ne legyen önmaga rekordja)
    const per = new Map<string, { ex: Exercise; b: { v: number; set: WorkoutSet } }>()
    for (const se of s.session_exercises) {
      const ex = exById(se.exercise_id)
      const b = ex && sessionBest(ex, se.sets)
      if (ex && b && b.v > (per.get(ex.id)?.b.v ?? 0)) per.set(ex.id, { ex, b })
    }
    for (const { ex, b } of per.values()) {
      const k = `${s.member_id}|${ex.id}`
      const prev = top.get(k)
      if (prev != null && b.v > prev * 1.0001 && Date.parse(s.started_at) >= sinceMs)
        out.push({ memberId: s.member_id, exercise: ex, text: setText(ex, b.set), date: s.started_at, sessionId: s.id, gainPct: prev > 0 ? ((b.v - prev) / prev) * 100 : null })
      top.set(k, Math.max(prev ?? 0, b.v))
    }
  }
  return out.reverse()
}
