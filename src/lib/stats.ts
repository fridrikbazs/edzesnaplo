import { e1rm, weekKey } from './format'
import type { Exercise, SessionFull, WorkoutSet } from './types'

type ExById = (id: string) => Exercise | undefined
export type Row = { week: string } & Record<string, number | string | null>

const work = (sets: WorkoutSet[]) => sets.filter((s) => s.done && !s.is_warmup)

/** Az utolsó n hét hétfői, a legrégebbitől a mostaniig. */
export function lastWeeks(n: number, now = new Date()): string[] {
  const out: string[] = []
  const d = new Date(now)
  for (let i = 0; i < n; i++) {
    out.unshift(weekKey(d))
    d.setDate(d.getDate() - 7)
  }
  return out
}

export function inPeriod(sessions: SessionFull[], weeks: string[]) {
  const first = weeks[0]
  return sessions.filter((s) => weekKey(s.started_at) >= first)
}

/** Hetente összegzett érték tagonként; hiányzó hét = 0 vagy null (fill szerint). */
export function weekly(
  sessions: SessionFull[],
  memberIds: string[],
  weeks: string[],
  value: (s: SessionFull) => number,
  fill: 0 | null = 0,
): Row[] {
  const idx = new Map(weeks.map((w, i) => [w, i]))
  const rows: Row[] = weeks.map((w) => ({ week: w, ...Object.fromEntries(memberIds.map((m) => [m, fill])) }))
  for (const s of sessions) {
    const i = idx.get(weekKey(s.started_at))
    if (i == null || !memberIds.includes(s.member_id)) continue
    rows[i][s.member_id] = ((rows[i][s.member_id] as number | null) ?? 0) + value(s)
  }
  return rows
}

export const sessionVolume = (s: SessionFull) =>
  s.session_exercises.reduce((sum, se) => sum + work(se.sets).reduce((a, x) => a + (Number(x.reps) || 0) * (Number(x.weight_kg) || 0), 0), 0)

export const sessionKm = (exById: ExById) => (s: SessionFull) =>
  s.session_exercises
    .filter((se) => exById(se.exercise_id)?.tracking_type === 'distance_time')
    .reduce((sum, se) => sum + work(se.sets).reduce((a, x) => a + (Number(x.distance_m) || 0), 0), 0) / 1000

export type ProgressMetric = 'e1rm' | 'max' | 'volume' | 'reps'

export const METRIC_LABEL: Record<ProgressMetric, string> = {
  e1rm: 'Becsült 1RM (kg)',
  max: 'Max súly (kg)',
  volume: 'Volumen (kg)',
  reps: 'Max ismétlés',
}

/** Egy gyakorlat heti legjobbja tagonként (null, ha azon a héten nem csinálta). */
export function exerciseProgress(
  sessions: SessionFull[],
  exerciseId: string,
  memberIds: string[],
  weeks: string[],
  metric: ProgressMetric,
): Row[] {
  const idx = new Map(weeks.map((w, i) => [w, i]))
  const rows: Row[] = weeks.map((w) => ({ week: w, ...Object.fromEntries(memberIds.map((m) => [m, null])) }))
  for (const s of sessions) {
    const i = idx.get(weekKey(s.started_at))
    if (i == null || !memberIds.includes(s.member_id)) continue
    for (const se of s.session_exercises) {
      if (se.exercise_id !== exerciseId) continue
      const sets = work(se.sets)
      let v: number | null = null
      if (metric === 'volume') v = sets.reduce((a, x) => a + (Number(x.reps) || 0) * (Number(x.weight_kg) || 0), 0)
      else
        for (const x of sets) {
          const c = metric === 'e1rm' ? e1rm(x.weight_kg, x.reps) : metric === 'max' ? Number(x.weight_kg) || null : x.reps
          if (c != null && (v == null || c > v)) v = c
        }
      if (v == null) continue
      const cur = rows[i][s.member_id] as number | null
      rows[i][s.member_id] = metric === 'volume' ? (cur ?? 0) + v : Math.max(cur ?? 0, v)
    }
  }
  for (const r of rows) for (const m of memberIds) if (typeof r[m] === 'number') r[m] = Math.round((r[m] as number) * 10) / 10
  return rows
}

/** Első és utolsó mért érték közti változás százalékban. */
export function trend(rows: Row[], memberId: string): { first: number; last: number; pct: number } | null {
  const vals = rows.map((r) => r[memberId]).filter((v): v is number => typeof v === 'number')
  if (vals.length < 2 || !vals[0]) return null
  const first = vals[0]
  const last = vals[vals.length - 1]
  return { first, last, pct: ((last - first) / first) * 100 }
}

export interface ExerciseCount { exerciseId: string; sessions: number; sets: number }

/** Leggyakoribb gyakorlatok (alkalmak száma szerint). */
export function favorites(sessions: SessionFull[], memberId: string): ExerciseCount[] {
  const m = new Map<string, ExerciseCount>()
  for (const s of sessions) {
    if (s.member_id !== memberId) continue
    for (const se of s.session_exercises) {
      const c = m.get(se.exercise_id) ?? { exerciseId: se.exercise_id, sessions: 0, sets: 0 }
      c.sessions += 1
      c.sets += work(se.sets).length
      m.set(se.exercise_id, c)
    }
  }
  return [...m.values()].sort((a, b) => b.sessions - a.sessions || b.sets - a.sets)
}

/** Munkasorozatok száma izomcsoportonként (az exercises.muscle mező szerint). */
export function setsByMuscle(sessions: SessionFull[], memberIds: string[], exById: ExById) {
  const groups = new Map<string, Record<string, number>>()
  for (const s of sessions) {
    if (!memberIds.includes(s.member_id)) continue
    for (const se of s.session_exercises) {
      const mu = exById(se.exercise_id)?.muscle ?? 'egyéb'
      if (mu === 'kardió') continue
      const g = groups.get(mu) ?? Object.fromEntries(memberIds.map((id) => [id, 0]))
      g[s.member_id] += work(se.sets).length
      groups.set(mu, g)
    }
  }
  return [...groups.entries()].map(([muscle, v]): Record<string, number | string> => ({ muscle, ...v }))
}

export interface PR { exerciseId: string; e1rm: number | null; maxKg: number | null; maxReps: number | null; date: string }

/** Személyes rekordok gyakorlatonként (teljes történet). */
export function personalRecords(sessions: SessionFull[], memberId: string, exById: ExById): PR[] {
  const m = new Map<string, PR>()
  for (const s of sessions) {
    if (s.member_id !== memberId) continue
    for (const se of s.session_exercises) {
      const ex = exById(se.exercise_id)
      if (!ex || (ex.tracking_type !== 'weight_reps' && ex.tracking_type !== 'reps')) continue
      const pr = m.get(se.exercise_id) ?? { exerciseId: se.exercise_id, e1rm: null, maxKg: null, maxReps: null, date: s.started_at }
      for (const x of work(se.sets)) {
        const e = e1rm(x.weight_kg, x.reps)
        if (e != null && (pr.e1rm == null || e > pr.e1rm)) { pr.e1rm = e; pr.date = s.started_at }
        const kg = Number(x.weight_kg) || null
        if (kg != null && (pr.maxKg == null || kg > pr.maxKg)) pr.maxKg = kg
        if (x.reps != null && (pr.maxReps == null || x.reps > pr.maxReps)) pr.maxReps = x.reps
      }
      m.set(se.exercise_id, pr)
    }
  }
  return [...m.values()].filter((p) => p.e1rm || p.maxReps).sort((a, b) => (b.e1rm ?? 0) - (a.e1rm ?? 0))
}

/** Hány egymást követő héten volt legalább egy edzés (az aktuális vagy előző héttől visszafelé). */
export function weekStreak(sessions: Pick<SessionFull, 'member_id' | 'started_at'>[], memberId: string, now = new Date()): number {
  const weeks = new Set(sessions.filter((s) => s.member_id === memberId).map((s) => weekKey(s.started_at)))
  const d = new Date(now)
  if (!weeks.has(weekKey(d))) d.setDate(d.getDate() - 7)
  let n = 0
  while (weeks.has(weekKey(d))) {
    n++
    d.setDate(d.getDate() - 7)
  }
  return n
}
