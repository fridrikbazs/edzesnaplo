/**
 * Heti munkasorozatok izomcsoportonként. A fő izom egy teljes sorozatot kap, a segítő izom felet
 * (pl. fekvenyomásnál a tricepsz), így a kar is reális számot mutat összetett gyakorlatok mellett.
 * Az ajánlott sávok általános hipertrófia-irányelvek (kb. 10–20 sorozat / izom / hét).
 */
import { targetsOf } from './anatomy'
import { workSets } from './format'
import type { Exercise, SessionFull } from './types'

export type MuscleStatus = 'none' | 'low' | 'ok' | 'high'
export interface MuscleWeek { id: string; label: string; sets: number; min: number; max: number; status: MuscleStatus }

const GROUPS: { id: string; label: string; keys: string[]; min: number; max: number }[] = [
  { id: 'mell', label: 'Mell', keys: ['chest'], min: 10, max: 20 },
  { id: 'hát', label: 'Hát', keys: ['back'], min: 10, max: 20 },
  { id: 'váll', label: 'Váll', keys: ['shoulders'], min: 8, max: 20 },
  { id: 'bicepsz', label: 'Bicepsz', keys: ['biceps'], min: 6, max: 14 },
  { id: 'tricepsz', label: 'Tricepsz', keys: ['triceps'], min: 6, max: 14 },
  { id: 'láb', label: 'Láb', keys: ['quads', 'hamstrings', 'glutes', 'calves'], min: 12, max: 30 },
  { id: 'has', label: 'Has', keys: ['abs'], min: 6, max: 16 },
  { id: 'alkar', label: 'Alkar', keys: ['forearms'], min: 0, max: 12 },
]

const DAY = 864e5

export function weeklyMuscleSets(all: SessionFull[], memberId: string, exById: (id: string) => Exercise | undefined, weekStart: Date): MuscleWeek[] {
  const start = weekStart.getTime()
  const end = start + 7 * DAY
  const count = new Map<string, number>()
  for (const s of all) {
    if (s.member_id !== memberId) continue
    const t = Date.parse(s.started_at)
    if (t < start || t >= end) continue
    for (const se of s.session_exercises) {
      const e = exById(se.exercise_id)
      if (!e || e.category !== 'strength' || e.muscle === 'kardió') continue
      const n = workSets(se.sets).length
      if (!n) continue
      const hl = targetsOf(e) as Record<string, 'primary' | 'secondary' | undefined>
      for (const g of GROUPS) {
        const w = Math.max(0, ...g.keys.map((k) => (hl[k] === 'primary' ? 1 : hl[k] === 'secondary' ? 0.5 : 0)))
        if (w) count.set(g.id, (count.get(g.id) ?? 0) + n * w)
      }
    }
  }
  return GROUPS
    .map((g) => {
      const sets = Math.round((count.get(g.id) ?? 0) * 2) / 2
      const status: MuscleStatus = sets === 0 ? 'none' : sets < g.min ? 'low' : sets > g.max ? 'high' : 'ok'
      return { id: g.id, label: g.label, sets, min: g.min, max: g.max, status }
    })
    .filter((g) => g.id !== 'alkar' || g.sets > 0)
}

/** Heti sorozatok izomcsoportonként egy tervezett listából (pl. kész program heti beosztása). */
export function plannedMuscleSets(items: { ex: Exercise; sets: number }[]): MuscleWeek[] {
  const count = new Map<string, number>()
  for (const { ex, sets } of items) {
    if (ex.category !== 'strength' || ex.muscle === 'kardió') continue
    const hl = targetsOf(ex) as Record<string, 'primary' | 'secondary' | undefined>
    for (const g of GROUPS) {
      const w = Math.max(0, ...g.keys.map((k) => (hl[k] === 'primary' ? 1 : hl[k] === 'secondary' ? 0.5 : 0)))
      if (w) count.set(g.id, (count.get(g.id) ?? 0) + sets * w)
    }
  }
  return GROUPS.map((g) => {
    const sets = Math.round((count.get(g.id) ?? 0) * 2) / 2
    const status: MuscleStatus = sets === 0 ? 'none' : sets < g.min ? 'low' : sets > g.max ? 'high' : 'ok'
    return { id: g.id, label: g.label, sets, min: g.min, max: g.max, status }
  }).filter((g) => g.id !== 'alkar' || g.sets > 0)
}
