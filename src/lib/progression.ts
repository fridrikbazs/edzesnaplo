/**
 * Súly- és ismétlésajánlás a legutóbbi alkalom és a nehézség-értékelés alapján.
 *
 * - nincs értékelés: ugyanaz, mint legutóbb
 * - megfelelő: marad ugyanaz a súly és ismétlésszám
 * - könnyű: kis előrelépés (+1 ismétlés; 12 fölött nagyobb súly, kevesebb ismétlés)
 * - nehéz: kisebb súly, több ismétlés
 * Az ismétlésszámot a becsült 1RM-ből (Epley) számoljuk vissza, így a súly és az ismétlés együtt mozog.
 */
import type { Exercise, Rating, WorkoutSet } from './types'

export const RATING_LABEL: Record<Rating, string> = { easy: 'Könnyű', ok: 'Megfelelő', hard: 'Nehéz' }

export type SetValues = Pick<WorkoutSet, 'reps' | 'weight_kg' | 'distance_m' | 'duration_s' | 'is_warmup'>

export interface Recommendation { sets: SetValues[]; note: string }

/**
 * Ha a sorozatokhoz RPE (érzett nehézség) is van, abból értékelés: átlag 7 alatt könnyű, 9,5 fölött nehéz, közte megfelelő.
 * Csak akkor használjuk, ha a gyakorlatot nem értékelték a Könnyű / Megfelelő / Nehéz gombokkal.
 */
export function ratingFromRpe(sets: Partial<WorkoutSet>[]): Rating | null {
  const r = sets.filter((s) => !s.is_warmup && s.done !== false && s.rpe != null).map((s) => Number(s.rpe))
  if (!r.length) return null
  const avg = r.reduce((a, b) => a + b, 0) / r.length
  return avg <= 7 ? 'easy' : avg >= 9.5 ? 'hard' : 'ok'
}

const e1 = (w: number, r: number) => w * (1 + r / 30)
const repsAt = (target: number, w: number) => Math.round(30 * (target / w - 1))
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const round = (w: number) => Math.round(w * 4) / 4

/** Súlylépcső: kézisúlyzónál 2 kg, kis súlynál 1 kg, egyébként 2,5 kg. */
export function weightStep(ex: Exercise, w: number) {
  if (w < 10) return 1
  return ex.equipment === 'kézisúlyzó' || ex.equipment === 'kettlebell' ? 2 : 2.5
}

const values = (s: Partial<WorkoutSet>): SetValues => ({
  reps: s.reps ?? null, weight_kg: s.weight_kg == null ? null : Number(s.weight_kg),
  distance_m: s.distance_m == null ? null : Number(s.distance_m), duration_s: s.duration_s ?? null, is_warmup: s.is_warmup ?? false,
})

/**
 * @param base az alap sorozatok (legutóbbi alkalom, vagy edzés közben a mostani kész sorozatok)
 * @param count hány sorozatra kell ajánlás (alapból annyi, ahány az alapban volt)
 */
export function recommend(ex: Exercise, base: WorkoutSet[], rating: Rating | null | undefined, count?: number): Recommendation | null {
  const done = base.filter((s) => s.done !== false)
  const warm = done.filter((s) => s.is_warmup)
  const work = done.filter((s) => !s.is_warmup)
  if (!work.length) return null
  const n = count ?? done.length
  const withWarm = (w: SetValues) => {
    const out = [...warm.map(values), ...Array.from({ length: Math.max(0, n - warm.length) }, () => w)]
    return out.slice(0, Math.max(n, 1))
  }

  // nincs értékelés: pontosan ugyanaz, mint legutóbb
  // megfelelő: szintén ugyanaz (sorozatonként), csak más felirattal
  if (!rating || rating === 'ok' || ex.tracking_type === 'distance_time') {
    const all = done.map(values)
    const out = Array.from({ length: Math.max(n, 1) }, (_, i) => all[i] ?? all[all.length - 1])
    return { sets: out, note: rating === 'ok' ? 'Megfelelő volt: maradunk' : 'Mint legutóbb' }
  }

  switch (ex.tracking_type) {
    case 'weight_reps': {
      // a legjobb munkasorozat az alap
      const top = [...work].sort((a, b) => (Number(b.weight_kg) || 0) - (Number(a.weight_kg) || 0) || (b.reps ?? 0) - (a.reps ?? 0))[0]
      const w = Number(top.weight_kg) || 0
      const r = top.reps ?? 0
      if (!w || !r) return { sets: withWarm(values(top)), note: 'Mint legutóbb' }
      const step = weightStep(ex, w)
      // segítő gépen a súly segítség: könnyűnél kevesebb, nehéznél több kell
      if (/segítő|assisted/i.test(`${ex.name} ${ex.name_en ?? ''}`)) {
        const w2 = rating === 'easy' ? Math.max(0, w - step) : rating === 'hard' ? w + step : w
        const note = rating === 'easy' ? `Könnyű volt: −${step.toLocaleString('hu-HU')} kg segítség` : rating === 'hard' ? `Nehéz volt: +${step.toLocaleString('hu-HU')} kg segítség` : 'Megfelelő volt: maradunk'
        return { sets: withWarm({ reps: r, weight_kg: round(w2), distance_m: null, duration_s: null, is_warmup: false }), note }
      }
      const cur = e1(w, r)
      let w2 = w
      let r2 = r
      let note = 'Mint legutóbb'
      if (rating === 'easy') {
        r2 = clamp(repsAt(cur * 1.02, w), r, r + 2)
        if (r2 === r) r2 = r + 1
        note = 'Könnyű volt: +1 ismétlés'
        if (r2 > Math.max(12, r)) {
          w2 = w + step
          r2 = clamp(repsAt(cur * 1.02, w2), 3, 20)
          note = `Könnyű volt: +${step.toLocaleString('hu-HU')} kg`
        }
      } else if (rating === 'hard') {
        w2 = Math.max(step, w - step)
        r2 = clamp(repsAt(cur, w2), r, r + 3)
        note = `Nehéz volt: −${step.toLocaleString('hu-HU')} kg, több ismétlés`
      }
      return { sets: withWarm({ reps: r2, weight_kg: round(w2), distance_m: null, duration_s: null, is_warmup: false }), note }
    }
    case 'reps': {
      const top = [...work].sort((a, b) => (b.reps ?? 0) - (a.reps ?? 0))[0]
      const d = rating === 'easy' ? 1 : rating === 'hard' ? -1 : 0
      const note = d > 0 ? 'Könnyű volt: +1 ismétlés' : d < 0 ? 'Nehéz volt: −1 ismétlés' : 'Mint legutóbb'
      return { sets: withWarm({ ...values(top), reps: Math.max(1, (top.reps ?? 0) + d) }), note }
    }
    case 'time': {
      const top = [...work].sort((a, b) => (b.duration_s ?? 0) - (a.duration_s ?? 0))[0]
      const f = rating === 'easy' ? 1.05 : rating === 'hard' ? 0.9 : 1
      const dur = Math.round(((top.duration_s ?? 0) * f) / 5) * 5
      return { sets: withWarm({ ...values(top), duration_s: dur }), note: f === 1 ? 'Mint legutóbb' : f > 1 ? 'Kicsit hosszabban' : 'Kicsit rövidebben' }
    }
    default:
      return { sets: done.map(values).slice(0, n), note: 'Mint legutóbb' }
  }
}
