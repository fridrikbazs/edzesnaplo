/**
 * Heti edzésterv-összeállító: a heti napok száma, a fókusz-izomcsoportok, az elérhető
 * eszközök, az edzés hossza és a cél alapján javasol felosztást és gyakorlatokat.
 */
import { PATTERNS, type Group, type PatternId } from './patterns'
import type { Exercise } from './types'

export type SplitId = 'fullbody' | 'ppl' | 'upper_lower' | 'ppl_ul'
export type DayType = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'fb_a' | 'fb_b' | 'fb_c'
export type Goal = 'strength' | 'hypertrophy' | 'endurance'
export type FocusGroup = Exclude<Group, 'cardio' | 'full'>

export const DAY_LABEL: Record<DayType, string> = {
  push: 'Push (mell, váll, tricepsz)',
  pull: 'Pull (hát, bicepsz)',
  legs: 'Lábnap',
  upper: 'Felsőtest',
  lower: 'Alsótest',
  fb_a: 'Teljes test A',
  fb_b: 'Teljes test B',
  fb_c: 'Teljes test C',
}

const DAY_SHORT: Record<DayType, string> = {
  push: 'Push', pull: 'Pull', legs: 'Láb', upper: 'Felsőtest', lower: 'Alsótest',
  fb_a: 'Teljes test A', fb_b: 'Teljes test B', fb_c: 'Teljes test C',
}

export const SPLITS: Record<SplitId, { label: string; why: string }> = {
  fullbody: { label: 'Teljes test', why: 'Minden izom hetente többször, rövidebb edzésekkel. Kezdőknek és heti 2–3 napra a legjobb.' },
  ppl: { label: 'Push / Pull / Láb', why: 'Nyomó, húzó és lábnap külön. Heti 3 vagy 6 napra ideális.' },
  upper_lower: { label: 'Felső / Alsó', why: 'Felsőtest és alsótest váltakozva, minden izom hetente kétszer. Heti 4 napra a klasszikus.' },
  ppl_ul: { label: 'Push / Pull / Láb + Felső / Alsó', why: 'Heti 5 napra: minden izom kétszer, de nem túl sűrűn.' },
}

/** Melyik felosztás jöhet szóba az adott napszámhoz; az első az ajánlott. */
export function splitOptions(days: number): SplitId[] {
  switch (days) {
    case 1: return ['fullbody']
    case 2: return ['fullbody', 'upper_lower']
    case 3: return ['fullbody', 'ppl']
    case 4: return ['upper_lower', 'fullbody']
    case 5: return ['ppl_ul', 'ppl']
    default: return ['ppl', 'upper_lower']
  }
}

export function daySequence(split: SplitId, days: number): DayType[] {
  const base: Record<SplitId, DayType[]> = {
    fullbody: ['fb_a', 'fb_b', 'fb_c'],
    ppl: ['push', 'pull', 'legs'],
    upper_lower: ['upper', 'lower'],
    ppl_ul: ['push', 'pull', 'legs', 'upper', 'lower'],
  }
  const seq = base[split]
  return Array.from({ length: days }, (_, i) => seq[i % seq.length])
}

/** A nap gyakorlat-helyei fontossági sorrendben; az edzés hossza szerint vágjuk le. */
const SLOTS: Record<DayType, PatternId[]> = {
  push: ['h_push', 'v_push', 'incline_push', 'lateral', 'triceps', 'chest_fly', 'triceps'],
  pull: ['v_pull', 'h_pull', 'rear_delt', 'biceps', 'h_pull', 'biceps', 'lat_iso'],
  legs: ['squat', 'hinge', 'lunge', 'ham_curl', 'quad_iso', 'calf', 'core'],
  upper: ['h_push', 'v_pull', 'incline_push', 'h_pull', 'v_push', 'triceps', 'biceps'],
  lower: ['squat', 'hinge', 'lunge', 'ham_curl', 'calf', 'glute', 'core'],
  fb_a: ['squat', 'h_push', 'h_pull', 'hinge', 'lateral', 'core', 'biceps'],
  fb_b: ['hinge', 'v_pull', 'incline_push', 'lunge', 'rear_delt', 'triceps', 'calf'],
  fb_c: ['squat', 'v_push', 'h_pull', 'glute', 'chest_fly', 'biceps', 'core'],
}

/** Fókusz esetén ezek kerülnek be pluszban (ha a nap amúgy is edzi azt a részt). */
const FOCUS_EXTRA: Record<FocusGroup, PatternId[]> = {
  chest: ['chest_fly'],
  back: ['lat_iso'],
  shoulders: ['rear_delt'],
  arms: ['biceps', 'triceps'],
  legs: ['quad_iso'],
  glutes: ['glute'],
  core: ['core_rot'],
}

export const FOCUS_LABEL: Record<FocusGroup, string> = {
  chest: 'Mell', back: 'Hát', shoulders: 'Váll', arms: 'Kar', legs: 'Láb', glutes: 'Farizom', core: 'Has',
}

export const EQUIPMENT = ['rúd', 'kézisúlyzó', 'gép', 'kábel', 'saját testsúly'] as const

export const DURATIONS = [
  { min: 45, exercises: 4 },
  { min: 60, exercises: 5 },
  { min: 75, exercises: 6 },
  { min: 90, exercises: 7 },
]

export const GOALS: Record<Goal, { label: string; compound: [number, number]; iso: [number, number] }> = {
  strength: { label: 'Erő', compound: [4, 5], iso: [3, 8] },
  hypertrophy: { label: 'Izomépítés', compound: [3, 8], iso: [3, 12] },
  endurance: { label: 'Állóképesség / formában tartás', compound: [3, 12], iso: [3, 15] },
}

export interface PlanInput {
  weekdays: number[] // 1 = hétfő … 7 = vasárnap
  split: SplitId
  focus: FocusGroup[]
  equipment: string[]
  exercisesPerDay: number
  goal: Goal
  /** kikerülendő gyakorlatok (pl. jelölt fájdalom miatt) */
  avoid?: (e: Exercise) => boolean
}

export interface PlannedExercise { exercise: Exercise; sets: number; reps: number | null; pattern: PatternId }
export interface PlannedDay { weekday: number; type: DayType; name: string; exercises: PlannedExercise[] }

const groupOf = (p: PatternId): Group => PATTERNS[p].group

export function generatePlan(input: PlanInput, all: Exercise[]): PlannedDay[] {
  const byName = new Map(all.map((e) => [e.name, e]))
  const allowed = new Set([...input.equipment, 'egyéb', ...(input.equipment.includes('kézisúlyzó') ? ['kettlebell'] : [])])
  const weekdays = [...input.weekdays].sort((a, b) => a - b)
  const seq = daySequence(input.split, weekdays.length)
  const seenType = new Map<DayType, number>()

  return seq.map((type, i) => {
    const variant = seenType.get(type) ?? 0
    seenType.set(type, variant + 1)
    let slots = SLOTS[type].slice(0, input.exercisesPerDay)
    // fókusz: plusz gyakorlat azokon a napokon, amelyek amúgy is edzik azt a részt
    // (fókuszonként felváltva, naponta legfeljebb 2)
    const trains = (f: FocusGroup) => SLOTS[type].some((p) => groupOf(p) === f || (f === 'glutes' && groupOf(p) === 'legs'))
    const extras: PatternId[] = []
    for (let k = 0; k < 2; k++)
      for (const f of input.focus) {
        const p = FOCUS_EXTRA[f][k]
        if (p && trains(f) && extras.length < 2 && slots.filter((s) => s === p).length < 2) extras.push(p)
      }
    for (const extra of extras) {
      // az első izolált gyakorlat elé tesszük, hogy a nagy gyakorlatok maradjanak elöl
      const at = slots.findIndex((p) => !PATTERNS[p].compound)
      slots = at < 0 ? [...slots, extra] : [...slots.slice(0, at), extra, ...slots.slice(at)]
    }

    const used = new Set<string>()
    const exercises: PlannedExercise[] = []
    for (const p of slots) {
      const candidates = (PATTERNS[p].names as string[]).map((n) => byName.get(n)).filter((e): e is Exercise => Boolean(e))
      const fitting = candidates.filter((e) => allowed.has(e.equipment))
      const pool = (fitting.length ? fitting : candidates).filter((e) => !used.has(e.id) && !input.avoid?.(e))
      if (!pool.length) continue
      // ugyanaz a naptípus másodszor a héten: más gyakorlatokkal
      const ex = pool[Math.min(variant, pool.length - 1)]
      used.add(ex.id)
      const g = GOALS[input.goal]
      const [sets, reps] = PATTERNS[p].compound ? g.compound : g.iso
      // a fókuszált rész nagy gyakorlatai egy plusz sorozatot kapnak
      const focused = PATTERNS[p].compound && input.focus.includes(PATTERNS[p].group as FocusGroup)
      exercises.push({
        exercise: ex,
        pattern: p,
        sets: sets + (focused ? 1 : 0),
        reps: ex.tracking_type === 'time' ? null : reps,
      })
    }
    const sameType = seq.filter((t) => t === type).length > 1
    const name = sameType ? `${DAY_SHORT[type]} ${variant + 1}` : DAY_SHORT[type]
    return { weekday: weekdays[i], type, name, exercises }
  })
}

export const WEEKDAYS = ['Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat', 'Vasárnap']
export const WEEKDAYS_SHORT = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V']

/** Alapértelmezett napok, egyenletesen elosztva. */
export function defaultWeekdays(n: number): number[] {
  const table: Record<number, number[]> = {
    1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6],
  }
  return table[n] ?? table[3]
}

/** Mai nap 1–7 (hétfő = 1). */
export const todayWeekday = (d = new Date()) => ((d.getDay() + 6) % 7) + 1
