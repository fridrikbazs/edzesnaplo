/**
 * Fájdalom / sérülés jelölése izomcsoportonként (vagy ízületenként). A tervező kikerüli az érintett gyakorlatokat,
 * edzés közben pedig figyelmeztetünk és helyettesítést ajánlunk.
 * enyhe: csak ahol fő izomként dolgozik; erős: ahol segítőként is.
 */
import type { Highlight } from '../components/BodyMap'
import { targetsOf } from './anatomy'
import { patternsOf, type PatternId } from './patterns'
import type { Exercise, Member } from './types'

export type InjuryLevel = 'enyhe' | 'erős'
export interface Injury { area: string; level: InjuryLevel; note?: string; since?: string }

type H = keyof Highlight
export const AREAS: { id: string; label: string; muscles?: H[]; patterns?: PatternId[] }[] = [
  { id: 'váll', label: 'Váll', muscles: ['shoulders'], patterns: ['v_push', 'dip', 'lateral', 'front_raise'] },
  { id: 'mell', label: 'Mell', muscles: ['chest'] },
  { id: 'hát', label: 'Hát (felső)', muscles: ['back'] },
  { id: 'derék', label: 'Derék', patterns: ['hinge', 'squat', 'shrug'] },
  { id: 'nyak', label: 'Nyak', patterns: ['shrug', 'v_push'] },
  { id: 'könyök', label: 'Könyök', muscles: ['triceps', 'biceps'], patterns: ['triceps', 'biceps', 'dip'] },
  { id: 'csukló', label: 'Csukló / alkar', muscles: ['forearms'], patterns: ['forearm', 'grip'] },
  { id: 'bicepsz', label: 'Bicepsz', muscles: ['biceps'] },
  { id: 'tricepsz', label: 'Tricepsz', muscles: ['triceps'] },
  { id: 'has', label: 'Has', muscles: ['abs'] },
  { id: 'csípő', label: 'Csípő / farizom', muscles: ['glutes'], patterns: ['adductor'] },
  { id: 'comb', label: 'Comb (elöl)', muscles: ['quads'] },
  { id: 'combhajlító', label: 'Combhajlító', muscles: ['hamstrings'], patterns: ['ham_curl'] },
  { id: 'térd', label: 'Térd', patterns: ['squat', 'lunge', 'quad_iso', 'cardio'] },
  { id: 'vádli', label: 'Vádli / boka', muscles: ['calves'], patterns: ['calf', 'cardio'] },
]
export const areaLabel = (id: string) => AREAS.find((a) => a.id === id)?.label ?? id

export const injuriesOf = (m: Pick<Member, 'injuries'> | null | undefined): Injury[] => (Array.isArray(m?.injuries) ? m!.injuries! : [])

/** Mely jelölt fájdalmak érintik a gyakorlatot (üres, ha egyik sem). */
export function injuryHits(ex: Exercise, injuries: Injury[]): Injury[] {
  if (!injuries.length || ex.category !== 'strength') return injuries.length && ex.category === 'cardio'
    ? injuries.filter((i) => AREAS.find((a) => a.id === i.area)?.patterns?.includes('cardio'))
    : []
  const t = targetsOf(ex) as Record<string, 'primary' | 'secondary' | undefined>
  const ps = patternsOf(ex.name)
  return injuries.filter((inj) => {
    const a = AREAS.find((x) => x.id === inj.area)
    if (!a) return false
    const muscle = (a.muscles ?? []).some((m) => t[m] === 'primary' || (inj.level === 'erős' && t[m] === 'secondary'))
    // ízületnél a mozgásminta dönt: enyhénél csak az első (fő) mintája, erősnél bármelyik
    const pattern = (a.patterns ?? []).some((p) => (inj.level === 'erős' ? ps.includes(p) : ps[0] === p))
    return muscle || pattern
  })
}
