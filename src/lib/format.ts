import type { Exercise, WorkoutSet } from './types'

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric', weekday: 'short' })

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('hu-HU', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

export function fmtDuration(totalSec: number | null | undefined): string {
  if (totalSec == null) return '–'
  const s = Math.round(totalSec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}

/** "25", "25:30" vagy "1:05:30" → másodperc. Egy szám percet jelent. */
export function parseDuration(text: string): number | null {
  const t = text.trim()
  if (!t) return null
  const parts = t.split(':').map((p) => Number(p.replace(',', '.')))
  if (parts.some((p) => !Number.isFinite(p) || p < 0)) return null
  if (parts.length === 1) return Math.round(parts[0] * 60)
  if (parts.length === 2) return Math.round(parts[0] * 60 + parts[1])
  if (parts.length === 3) return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2])
  return null
}

export function parseNum(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** Tempó perc/km formában. */
export function pace(distanceM: number | null, durationS: number | null): string {
  if (!distanceM || !durationS) return '–'
  return `${fmtDuration(durationS / (distanceM / 1000))} /km`
}

export const fmtKg = (kg: number | null | undefined) =>
  kg == null ? '–' : `${Number(kg).toLocaleString('hu-HU', { maximumFractionDigits: 2 })} kg`

export const fmtKm = (m: number | null | undefined) =>
  m == null ? '–' : `${(Number(m) / 1000).toLocaleString('hu-HU', { maximumFractionDigits: 2 })} km`

/** Becsült egyismétléses maximum (Epley), csak 1–10 ismétlésre. */
export function e1rm(weight: number | null, reps: number | null): number | null {
  if (!weight || !reps || reps < 1 || reps > 10) return null
  return reps === 1 ? Number(weight) : Number(weight) * (1 + reps / 30)
}

export const workSets = (sets: WorkoutSet[]) => sets.filter((s) => s.done && !s.is_warmup)

export const volume = (sets: WorkoutSet[]) =>
  workSets(sets).reduce((sum, s) => sum + (Number(s.reps) || 0) * (Number(s.weight_kg) || 0), 0)

export function describeSet(ex: Exercise, s: WorkoutSet): string {
  switch (ex.tracking_type) {
    case 'weight_reps':
      return `${s.weight_kg ?? 0} kg × ${s.reps ?? 0}${s.rpe ? ` @${Number(s.rpe).toLocaleString('hu-HU')}` : ''}`
    case 'reps':
      return `${s.reps ?? 0} ism.${s.weight_kg ? ` +${s.weight_kg} kg` : ''}`
    case 'distance_time':
      return `${fmtKm(s.distance_m)} · ${fmtDuration(s.duration_s)} · ${pace(s.distance_m, s.duration_s)}`
    case 'time':
      return fmtDuration(s.duration_s)
  }
}

export const TRACKING_LABEL: Record<Exercise['tracking_type'], string> = {
  weight_reps: 'Súly × ismétlés',
  reps: 'Csak ismétlés',
  distance_time: 'Táv + idő',
  time: 'Csak idő',
}

/** Becsült 1RM erőszinthez: 12 ismétlés fölött 12-vel számol (Epley). */
export function e1rmCapped(weight: number | null, reps: number | null): number | null {
  if (!weight || !reps || reps < 1) return null
  const r = Math.min(reps, 12)
  return r === 1 ? Number(weight) : Number(weight) * (1 + r / 30)
}

/** Az adott dátum hetének hétfője (helyi idő), YYYY-MM-DD formában. */
export function weekKey(d: Date | string): string {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

export const fmtWeek = (key: string) => {
  const [, m, d] = key.split('-').map(Number)
  return `${m}.${String(d).padStart(2, '0')}.`
}
