/** Személyes rekordok és a legutóbbi alkalom értékei gyakorlatonként, edzés közbeni használatra. */
import { fetchFinishedSessions } from './api'
import { withCache } from './cache'
import { e1rm } from './format'
import type { Exercise, Rating, SessionFull, WorkoutSet } from './types'

export interface Best {
  e1rm?: number
  kg?: number
  reps?: number
  dist?: number
  dur?: number
  /** másodperc / km, legalább 1 km-es távon; kisebb a jobb */
  pace?: number
}

export interface History {
  /** gyakorlat → a legutóbbi alkalom kész munkasorozatai */
  prev: Record<string, WorkoutSet[]>
  /** gyakorlat → eddigi legjobbak */
  bests: Record<string, Best>
  /** gyakorlat → a legutóbbi alkalom nehézség-értékelése */
  rating?: Record<string, Rating | null>
}

const work = (sets: WorkoutSet[]) => sets.filter((x) => x.done && !x.is_warmup)

export function buildHistory(sessions: SessionFull[], excludeId?: string): History {
  const prev: History['prev'] = {}
  const bests: History['bests'] = {}
  const rating: Record<string, Rating | null> = {}
  const sorted = [...sessions].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
  for (const s of sorted) {
    if (s.id === excludeId) continue
    for (const se of s.session_exercises) {
      const w = work(se.sets)
      if (!w.length) continue
      if (!prev[se.exercise_id]) {
        prev[se.exercise_id] = se.sets.filter((x) => x.done)
        rating[se.exercise_id] = se.rating ?? null
      }
      const b = (bests[se.exercise_id] ??= {})
      for (const x of w) bump(b, x)
    }
  }
  return { prev, bests, rating }
}

function bump(b: Best, x: WorkoutSet) {
  const e = e1rm(x.weight_kg, x.reps)
  if (e != null && e > (b.e1rm ?? 0)) b.e1rm = e
  const kg = Number(x.weight_kg) || 0
  if (kg > (b.kg ?? 0)) b.kg = kg
  if ((x.reps ?? 0) > (b.reps ?? 0)) b.reps = x.reps!
  const d = Number(x.distance_m) || 0
  if (d > (b.dist ?? 0)) b.dist = d
  if ((x.duration_s ?? 0) > (b.dur ?? 0)) b.dur = x.duration_s!
  const p = paceOf(x)
  if (p != null && (b.pace == null || p < b.pace)) b.pace = p
}

const paceOf = (x: WorkoutSet) =>
  x.distance_m && x.duration_s && Number(x.distance_m) >= 1000 ? x.duration_s / (Number(x.distance_m) / 1000) : null

/**
 * Milyen rekordot dönt meg egy sorozat? Csak akkor jelez, ha már volt korábbi
 * eredmény az adott gyakorlatban (az első alkalom nem „rekord”).
 */
export function recordsBroken(ex: Exercise, x: WorkoutSet, best: Best | undefined): string[] {
  if (!best || x.is_warmup) return []
  const out: string[] = []
  switch (ex.tracking_type) {
    case 'weight_reps': {
      const e = e1rm(x.weight_kg, x.reps)
      const kg = Number(x.weight_kg) || 0
      if (best.kg != null && kg > best.kg) out.push('Legnagyobb súly')
      if (best.e1rm != null && e != null && e > best.e1rm + 0.01) out.push('Becsült 1RM')
      break
    }
    case 'reps':
      if (best.reps != null && (x.reps ?? 0) > best.reps) out.push('Legtöbb ismétlés')
      break
    case 'distance_time': {
      if (best.dist != null && (Number(x.distance_m) || 0) > best.dist) out.push('Leghosszabb táv')
      const p = paceOf(x)
      if (best.pace != null && p != null && p < best.pace) out.push('Legjobb tempó')
      break
    }
    case 'time':
      if (best.dur != null && (x.duration_s ?? 0) > best.dur) out.push('Leghosszabb idő')
      break
  }
  return out
}

/** A rekord a mostani edzés korábbi sorozataival együtt számolva. */
export function withSession(best: Best | undefined, earlier: WorkoutSet[]): Best | undefined {
  if (!best) return best
  const b = { ...best }
  for (const x of work(earlier)) bump(b, x)
  return b
}

/** A tag edzéstörténete (gyorsítótárazva, így offline is van tipp és rekord). */
export function fetchHistory(memberId: string): Promise<History> {
  return withCache(`history.${memberId}`, async () => buildHistory(await fetchFinishedSessions({ memberId, limit: 400 })))
}
