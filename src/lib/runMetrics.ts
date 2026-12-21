/**
 * Futásadatok értelmezése: becsült max. pulzus, pulzuszónák, lépésfrekvencia.
 * A max. pulzust a Tanaka-képlettel becsüljük (208 − 0,7 × életkor), ami pontosabb a régi 220 − életkornál.
 */
import type { Member } from './types'

export function maxHrOf(m: Pick<Member, 'birth_year'> | null | undefined): number | null {
  if (!m?.birth_year) return null
  const age = new Date().getFullYear() - m.birth_year
  if (age < 10 || age > 100) return null
  return Math.round(208 - 0.7 * age)
}

export interface Zone { n: 1 | 2 | 3 | 4 | 5; label: string; hint: string; color: string; from: number; to: number }
const ZONES: Omit<Zone, 'from' | 'to'>[] = [
  { n: 1, label: 'Regeneráló', hint: 'nagyon könnyű, levezetés', color: '#60a5fa' },
  { n: 2, label: 'Alapállóképesség', hint: 'beszélgetős tempó, zsírégetés, aerob alap', color: '#34d399' },
  { n: 3, label: 'Tempó', hint: 'közepesen nehéz, már csak pár szó megy', color: '#facc15' },
  { n: 4, label: 'Küszöb', hint: 'nehéz, kb. 10 km–félmaraton versenytempó', color: '#fb923c' },
  { n: 5, label: 'Maximális', hint: 'nagyon nehéz, rövid intervallok', color: '#ef4444' },
]
const BOUNDS = [0.5, 0.6, 0.7, 0.8, 0.9, 1.0]

export function zones(max: number): Zone[] {
  return ZONES.map((z, i) => ({ ...z, from: Math.round(max * BOUNDS[i]), to: Math.round(max * BOUNDS[i + 1]) }))
}

export function zoneOf(hr: number | null | undefined, max: number | null): Zone | null {
  if (!hr || !max) return null
  const zs = zones(max)
  if (hr < zs[0].from) return zs[0]
  return zs.find((z) => hr < z.to) ?? zs[4]
}

/** Lépés / perc a teljes futásra. */
export function cadence(steps: number | null | undefined, durationS: number | null | undefined): number | null {
  if (!steps || !durationS || durationS < 60) return null
  const c = Math.round(steps / (durationS / 60))
  return c > 60 && c < 260 ? c : null
}

/** Lépéshossz méterben. */
export function strideM(steps: number | null | undefined, distanceM: number | null | undefined): number | null {
  if (!steps || !distanceM) return null
  const s = distanceM / steps
  return s > 0.3 && s < 3 ? Math.round(s * 100) / 100 : null
}

export const intOrNull = (v: string): number | null => {
  const n = Number(v.replace(/\s/g, '').replace(',', '.'))
  return v.trim() && Number.isFinite(n) && n > 0 ? Math.round(n) : null
}

/** Ésszerű-e a megadott érték (elírás ellen). */
export function checkMetrics(m: { avg_hr?: number | null; max_hr?: number | null; steps?: number | null; elevation_m?: number | null }): string | null {
  if (m.avg_hr != null && (m.avg_hr < 40 || m.avg_hr > 230)) return 'Az átlagpulzus 40 és 230 között lehet.'
  if (m.max_hr != null && (m.max_hr < 60 || m.max_hr > 240)) return 'A max. pulzus 60 és 240 között lehet.'
  if (m.avg_hr != null && m.max_hr != null && m.max_hr < m.avg_hr) return 'A max. pulzus nem lehet kisebb az átlagnál.'
  if (m.steps != null && m.steps > 200000) return 'Túl nagy lépésszám.'
  if (m.elevation_m != null && m.elevation_m > 10000) return 'Túl nagy szintemelkedés.'
  return null
}
