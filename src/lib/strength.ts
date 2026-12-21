/**
 * Erőszint-becslés izomcsoportonként.
 *
 * A küszöbök a testsúlyhoz mért becsült 1RM-re (vagy ismétlésszámra / időre)
 * vonatkoznak, felnőtt férfi alapértékkel. Forrásként a nyilvánosan elérhető
 * erőszint-táblázatokat (strengthlevel.com, Jeff Nippard szintjei, ExRx) vettük
 * alapul, és a gépes / kézisúlyzós gyakorlatokra arányosan becsültük.
 * Ez tájékoztató jellegű, nem tudományos mérés.
 */
import { e1rmCapped } from './format'
import type { Exercise, Member, SessionFull } from './types'

export type MuscleId =
  | 'chest' | 'shoulders' | 'back' | 'biceps' | 'triceps' | 'abs'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves'

export const MUSCLES: Record<MuscleId, string> = {
  chest: 'Mell',
  shoulders: 'Váll',
  back: 'Hát',
  biceps: 'Bicepsz',
  triceps: 'Tricepsz',
  abs: 'Has',
  quads: 'Comb elülső (quadriceps)',
  hamstrings: 'Comb hátsó (hamstring)',
  glutes: 'Farizom',
  calves: 'Vádli',
}

export const LEVELS = [
  { name: 'Kezdő', color: '#22c55e' },
  { name: 'Átlagos', color: '#facc15' },
  { name: 'Haladó', color: '#fb923c' },
  { name: 'Profi', color: '#dc2626' },
  { name: 'Elit', color: '#a855f7' },
] as const

type Kind = 'ratio' | 'reps' | 'seconds'
interface Standard {
  kind: Kind
  /** Az Átlagos, Haladó, Profi, Elit szint alsó határa (férfi, 18–39 év). */
  male: [number, number, number, number]
  /** Női küszöbök; ha nincs megadva, a férfi érték × femaleFactor. */
  female?: [number, number, number, number]
  femaleFactor?: number
  muscles: MuscleId[]
}

const UPPER = 0.6
const LOWER = 0.72

/** Kulcs: a gyakorlat neve az adatbázisban. Kézisúlyzónál egy súlyzó súlya számít. */
export const STANDARDS: Record<string, Standard> = {
  'Fekvenyomás':                    { kind: 'ratio', male: [0.75, 1.0, 1.5, 2.0], femaleFactor: UPPER, muscles: ['chest', 'triceps'] },
  'Ferde fekvenyomás':              { kind: 'ratio', male: [0.65, 0.85, 1.25, 1.65], femaleFactor: UPPER, muscles: ['chest', 'shoulders'] },
  'Fekvenyomás kézisúlyzóval':      { kind: 'ratio', male: [0.28, 0.4, 0.58, 0.78], femaleFactor: UPPER, muscles: ['chest'] },
  'Ferde nyomás kézisúlyzóval':     { kind: 'ratio', male: [0.25, 0.35, 0.5, 0.68], femaleFactor: UPPER, muscles: ['chest', 'shoulders'] },
  'Mellgép (chest press)':          { kind: 'ratio', male: [0.6, 0.9, 1.3, 1.75], femaleFactor: UPPER, muscles: ['chest'] },
  'Tárogatás gépen (pec deck)':     { kind: 'ratio', male: [0.5, 0.75, 1.1, 1.5], femaleFactor: UPPER, muscles: ['chest'] },
  'Tolódzkodás':                    { kind: 'reps', male: [3, 10, 20, 30], female: [1, 4, 10, 16], muscles: ['triceps', 'chest'] },
  'Fekvőtámasz':                    { kind: 'reps', male: [15, 30, 50, 70], female: [5, 15, 30, 45], muscles: ['chest'] },
  'Vállból nyomás rúddal':          { kind: 'ratio', male: [0.5, 0.65, 0.95, 1.25], femaleFactor: UPPER, muscles: ['shoulders', 'triceps'] },
  'Vállból nyomás kézisúlyzóval':   { kind: 'ratio', male: [0.2, 0.3, 0.42, 0.58], femaleFactor: UPPER, muscles: ['shoulders'] },
  'Vállnyomó gép':                  { kind: 'ratio', male: [0.45, 0.65, 0.95, 1.3], femaleFactor: UPPER, muscles: ['shoulders'] },
  'Oldalemelés':                    { kind: 'ratio', male: [0.08, 0.13, 0.19, 0.26], femaleFactor: UPPER, muscles: ['shoulders'] },
  'Húzódzkodás':                    { kind: 'reps', male: [2, 8, 15, 22], female: [1, 3, 8, 13], muscles: ['back', 'biceps'] },
  'Lehúzás csigán':                 { kind: 'ratio', male: [0.6, 0.8, 1.05, 1.35], femaleFactor: UPPER, muscles: ['back'] },
  'Döntött törzsű evezés rúddal':   { kind: 'ratio', male: [0.6, 0.85, 1.15, 1.5], femaleFactor: UPPER, muscles: ['back'] },
  'Egykezes evezés kézisúlyzóval':  { kind: 'ratio', male: [0.3, 0.45, 0.65, 0.85], femaleFactor: UPPER, muscles: ['back'] },
  'Ülő evezés csigán':              { kind: 'ratio', male: [0.6, 0.85, 1.15, 1.5], femaleFactor: UPPER, muscles: ['back'] },
  'Evezés gépen':                   { kind: 'ratio', male: [0.6, 0.85, 1.15, 1.5], femaleFactor: UPPER, muscles: ['back'] },
  'Felhúzás':                       { kind: 'ratio', male: [1.25, 1.5, 2.25, 3.0], femaleFactor: LOWER, muscles: ['back', 'hamstrings', 'glutes'] },
  'Bicepsz hajlítás rúddal':        { kind: 'ratio', male: [0.3, 0.45, 0.65, 0.85], femaleFactor: UPPER, muscles: ['biceps'] },
  'Bicepsz hajlítás kézisúlyzóval': { kind: 'ratio', male: [0.15, 0.24, 0.35, 0.48], femaleFactor: UPPER, muscles: ['biceps'] },
  'Kalapács bicepsz':               { kind: 'ratio', male: [0.16, 0.25, 0.37, 0.5], femaleFactor: UPPER, muscles: ['biceps'] },
  'Tricepsz letolás csigán':        { kind: 'ratio', male: [0.3, 0.45, 0.65, 0.9], femaleFactor: UPPER, muscles: ['triceps'] },
  'Francia nyomás':                 { kind: 'ratio', male: [0.3, 0.45, 0.65, 0.85], femaleFactor: UPPER, muscles: ['triceps'] },
  'Guggolás (rúd)':                 { kind: 'ratio', male: [1.0, 1.25, 1.75, 2.5], femaleFactor: LOWER, muscles: ['quads', 'glutes'] },
  'Front guggolás':                 { kind: 'ratio', male: [0.8, 1.05, 1.45, 2.0], femaleFactor: LOWER, muscles: ['quads'] },
  'Lábtolás gépen':                 { kind: 'ratio', male: [1.5, 2.25, 3.25, 4.25], femaleFactor: LOWER, muscles: ['quads', 'glutes'] },
  'Lábnyújtás gépen':               { kind: 'ratio', male: [0.5, 0.8, 1.1, 1.5], femaleFactor: LOWER, muscles: ['quads'] },
  'Kitörés kézisúlyzóval':          { kind: 'ratio', male: [0.2, 0.32, 0.48, 0.65], femaleFactor: LOWER, muscles: ['quads', 'glutes'] },
  'Bolgár guggolás':                { kind: 'ratio', male: [0.18, 0.3, 0.45, 0.6], femaleFactor: LOWER, muscles: ['quads', 'glutes'] },
  'Lábhajlítás gépen':              { kind: 'ratio', male: [0.4, 0.6, 0.85, 1.15], femaleFactor: LOWER, muscles: ['hamstrings'] },
  'Román felhúzás':                 { kind: 'ratio', male: [0.75, 1.1, 1.6, 2.1], femaleFactor: LOWER, muscles: ['hamstrings', 'glutes'] },
  'Csípőemelés (hip thrust)':       { kind: 'ratio', male: [1.0, 1.5, 2.25, 3.0], femaleFactor: 0.85, muscles: ['glutes'] },
  'Vádliemelés gépen':              { kind: 'ratio', male: [0.75, 1.25, 1.85, 2.5], femaleFactor: LOWER, muscles: ['calves'] },
  'Hasprés gépen':                  { kind: 'ratio', male: [0.4, 0.6, 0.85, 1.15], femaleFactor: UPPER, muscles: ['abs'] },
  'Lábemelés függésben':            { kind: 'reps', male: [5, 12, 20, 30], female: [3, 8, 15, 22], muscles: ['abs'] },
  'Fekvenyomás Smith-gépen':        { kind: 'ratio', male: [0.7, 0.95, 1.4, 1.85], femaleFactor: UPPER, muscles: ['chest', 'triceps'] },
  'Szűk fogású fekvenyomás':        { kind: 'ratio', male: [0.65, 0.9, 1.3, 1.7], femaleFactor: UPPER, muscles: ['triceps', 'chest'] },
  'Negatív fekvenyomás':            { kind: 'ratio', male: [0.8, 1.05, 1.55, 2.05], femaleFactor: UPPER, muscles: ['chest'] },
  'Tárogatás kézisúlyzóval':        { kind: 'ratio', male: [0.12, 0.2, 0.3, 0.42], femaleFactor: UPPER, muscles: ['chest'] },
  'Arnold-nyomás':                  { kind: 'ratio', male: [0.18, 0.27, 0.38, 0.52], femaleFactor: UPPER, muscles: ['shoulders'] },
  'Oldalemelés csigán':             { kind: 'ratio', male: [0.05, 0.09, 0.14, 0.2], femaleFactor: UPPER, muscles: ['shoulders'] },
  'Fordított tárogatás gépen':      { kind: 'ratio', male: [0.3, 0.5, 0.75, 1.0], femaleFactor: UPPER, muscles: ['shoulders'] },
  'Állúhúzás (fordított fogás)':    { kind: 'reps', male: [3, 9, 16, 24], female: [1, 4, 9, 14], muscles: ['back', 'biceps'] },
  'T-rúd evezés':                   { kind: 'ratio', male: [0.6, 0.85, 1.2, 1.6], femaleFactor: UPPER, muscles: ['back'] },
  'Pendlay evezés':                 { kind: 'ratio', male: [0.55, 0.8, 1.1, 1.45], femaleFactor: UPPER, muscles: ['back'] },
  'Szumó felhúzás':                 { kind: 'ratio', male: [1.25, 1.5, 2.25, 3.0], femaleFactor: LOWER, muscles: ['glutes', 'back', 'hamstrings'] },
  'Trap bar felhúzás':              { kind: 'ratio', male: [1.3, 1.6, 2.35, 3.1], femaleFactor: LOWER, muscles: ['quads', 'glutes', 'back'] },
  'Hack guggolás gépen':            { kind: 'ratio', male: [1.0, 1.4, 2.0, 2.7], femaleFactor: LOWER, muscles: ['quads'] },
  'Guggolás Smith-gépen':           { kind: 'ratio', male: [0.95, 1.2, 1.7, 2.4], femaleFactor: LOWER, muscles: ['quads', 'glutes'] },
  'Serleg guggolás (goblet)':       { kind: 'ratio', male: [0.3, 0.45, 0.65, 0.85], femaleFactor: LOWER, muscles: ['quads'] },
  'Ülő lábhajlítás gépen':          { kind: 'ratio', male: [0.45, 0.65, 0.9, 1.2], femaleFactor: LOWER, muscles: ['hamstrings'] },
  'Csípőemelés gépen':              { kind: 'ratio', male: [0.9, 1.4, 2.1, 2.8], femaleFactor: 0.85, muscles: ['glutes'] },
  'Ülő vádliemelés gépen':          { kind: 'ratio', male: [0.5, 0.85, 1.3, 1.8], femaleFactor: LOWER, muscles: ['calves'] },
  'EZ-rudas bicepsz hajlítás':      { kind: 'ratio', male: [0.3, 0.45, 0.65, 0.85], femaleFactor: UPPER, muscles: ['biceps'] },
  'Scott-padon hajlítás':           { kind: 'ratio', male: [0.25, 0.4, 0.55, 0.75], femaleFactor: UPPER, muscles: ['biceps'] },
  'Bicepsz hajlítás csigán':        { kind: 'ratio', male: [0.25, 0.4, 0.6, 0.8], femaleFactor: UPPER, muscles: ['biceps'] },
  'Tricepsz letolás kötéllel':      { kind: 'ratio', male: [0.25, 0.4, 0.6, 0.8], femaleFactor: UPPER, muscles: ['triceps'] },
  'Kábeles hasprés (térdelő)':      { kind: 'ratio', male: [0.4, 0.65, 0.95, 1.3], femaleFactor: UPPER, muscles: ['abs'] },
  'Plank':                          { kind: 'seconds', male: [45, 90, 150, 240], female: [40, 80, 130, 210], muscles: ['abs'] },
}

/** Életkori szorzó a küszöbökre (a 40 év felettiek alacsonyabb küszöböt kapnak). */
export function ageFactor(birthYear: number | null, now = new Date()): number {
  if (!birthYear) return 1
  const age = now.getFullYear() - birthYear
  if (age < 18) return 0.85
  if (age < 40) return 1
  if (age < 50) return 0.92
  if (age < 60) return 0.82
  return 0.7
}

function thresholds(std: Standard, m: Member): [number, number, number, number] {
  const base = m.sex === 'female'
    ? std.female ?? (std.male.map((v) => v * (std.femaleFactor ?? 0.65)) as [number, number, number, number])
    : std.male
  const f = std.kind === 'ratio' ? ageFactor(m.birth_year) : ageFactor(m.birth_year) ** 0.5
  return base.map((v) => v * f) as [number, number, number, number]
}

/** Folytonos pontszám 0–4.99 között: egész része a szint indexe. */
export function scoreFor(value: number, t: [number, number, number, number]): number {
  if (value < t[0]) return Math.max(0, (value / t[0]) * 0.999)
  for (let i = 0; i < 3; i++)
    if (value < t[i + 1]) return i + 1 + (value - t[i]) / (t[i + 1] - t[i]) * 0.999
  return Math.min(4.99, 4 + (value - t[3]) / t[3])
}

export interface ExerciseResult {
  exercise: Exercise
  value: number          // ratio, ismétlés vagy másodperc
  best: string           // ember számára olvasható csúcs
  score: number
  nextTarget: string | null
}

export interface MuscleResult {
  muscle: MuscleId
  score: number | null
  level: number | null
  exercises: ExerciseResult[]
}

export function profileComplete(m: Member): boolean {
  return Boolean(m.body_weight_kg && m.sex)
}

/** Hiányzó alapadatok (nem, testsúly, magasság, születési év): ilyenkor felkiáltójel jelzi a Profil gombon. */
export function missingBasics(m: Member): string[] {
  const out: string[] = []
  if (!m.sex) out.push('nem')
  if (!m.body_weight_kg) out.push('testsúly')
  if (!m.height_cm) out.push('magasság')
  if (!m.birth_year) out.push('születési év')
  return out
}

/** Egy tag izomcsoportonkénti szintje a teljes edzéstörténete alapján. */
export function analyzeMember(
  m: Member,
  sessions: SessionFull[],
  exerciseById: (id: string) => Exercise | undefined,
): Record<MuscleId, MuscleResult> {
  const bw = Number(m.body_weight_kg) || 0
  const peak = new Map<string, number>() // exercise_id -> csúcs (kg 1RM / ismétlés / mp)
  for (const s of sessions) {
    if (s.member_id !== m.id) continue
    for (const se of s.session_exercises) {
      const ex = exerciseById(se.exercise_id)
      if (!ex || !STANDARDS[ex.name]) continue
      const kind = STANDARDS[ex.name].kind
      for (const set of se.sets) {
        if (!set.done || set.is_warmup) continue
        const v = kind === 'ratio' ? e1rmCapped(set.weight_kg, set.reps) ?? 0
          : kind === 'reps' ? set.reps ?? 0
          : set.duration_s ?? 0
        if (v > (peak.get(ex.id) ?? 0)) peak.set(ex.id, v)
      }
    }
  }

  const out = Object.fromEntries(
    (Object.keys(MUSCLES) as MuscleId[]).map((k): [MuscleId, MuscleResult] => [k, { muscle: k, score: null, level: null, exercises: [] }]),
  ) as Record<MuscleId, MuscleResult>

  for (const [exId, raw] of peak) {
    const ex = exerciseById(exId)!
    const std = STANDARDS[ex.name]
    if (std.kind === 'ratio' && !bw) continue
    const t = thresholds(std, m)
    const value = std.kind === 'ratio' ? raw / bw : raw
    const score = scoreFor(value, t)
    const lvl = Math.floor(score)
    const unit = (v: number) => std.kind === 'ratio' ? `${(Math.round(v * bw * 2) / 2).toLocaleString('hu-HU')} kg` : std.kind === 'reps' ? `${Math.ceil(v)} ism.` : `${Math.ceil(v)} mp`
    const hu = (v: number, d = 1) => v.toLocaleString('hu-HU', { maximumFractionDigits: d })
    const best = std.kind === 'ratio' ? `${hu(raw)} kg (1RM) · ${hu(value, 2)}× testsúly` : unit(raw)
    const nextTarget = lvl < 4 ? `${LEVELS[lvl + 1].name}: ${unit(t[lvl])}${std.kind === 'ratio' ? ' 1RM' : ''}` : null
    const res: ExerciseResult = { exercise: ex, value, best, score, nextTarget }
    for (const mu of std.muscles) {
      // a másodlagos izmokra kisebb súllyal (×0,85) számít
      const isPrimary = std.muscles[0] === mu
      const eff = isPrimary ? score : score * 0.85
      out[mu].exercises.push({ ...res, score: eff })
      if (out[mu].score == null || eff > out[mu].score!) out[mu].score = eff
    }
  }
  for (const r of Object.values(out)) {
    r.exercises.sort((a, b) => b.score - a.score)
    r.level = r.score == null ? null : Math.floor(r.score)
  }
  return out
}
