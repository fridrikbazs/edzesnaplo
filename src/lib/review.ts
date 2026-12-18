/**
 * Sablonok és heti tervek értékelése (1–5 csillag + rövid szöveges visszajelzés).
 *
 * Általános, kutatásokon alapuló irányelvekből dolgozik:
 * - izomcsoportonként heti ~10–20 munkasorozat (láb: több izom, 20–45),
 * - egy edzésen egy izomra ~10 sorozat fölött már kicsi a plusz haszon,
 * - ugyanaz az izom hetente legalább kétszer, de két erős nap között ~48 óra pihenő,
 * - nyomó és húzó gyakorlatok nagyjából egyensúlyban,
 * - az összetett (nagy) gyakorlatok az edzés elején,
 * - és ha már van edzés a sablonnal: nőnek-e a súlyok / ismétlések.
 */
import { e1rmCapped, workSets } from './format'
import { patternsOf, PATTERNS } from './patterns'
import type { Exercise, SessionFull, TemplateExercise } from './types'

export type FindingKind = 'good' | 'low' | 'high' | 'tip'
export interface Finding { kind: FindingKind; text: string }
export interface Review { stars: number; headline: string; findings: Finding[] }

type ExById = (id: string) => Exercise | undefined
interface Tpl { id: string; template_exercises: TemplateExercise[] }

const MAJOR = ['mell', 'hát', 'láb', 'váll'] as const
const COUNTED = ['mell', 'hát', 'váll', 'kar', 'láb', 'has']
export const weeklyTarget = (m: string) => (m === 'láb' ? { min: 20, max: 45 } : m === 'kar' || m === 'has' ? { min: 6, max: 20 } : { min: 10, max: 20 })
const perSessionMax = (m: string) => (m === 'láb' ? 18 : 10)

const isStrength = (e?: Exercise) => !!e && e.category === 'strength' && e.muscle !== 'kardió' && e.muscle !== 'egyéb'

function finish(penalty: number, findings: (Finding & { w?: number })[]): Review {
  const stars = Math.max(1, Math.min(5, Math.round((5 - penalty) * 2) / 2))
  const headline = stars >= 4.5 ? 'Kiváló összeállítás' : stars >= 3.5 ? 'Jó, kis finomítással' : stars >= 2.5 ? 'Közepes, van min javítani' : 'Érdemes átdolgozni'
  const order: Record<FindingKind, number> = { high: 0, low: 1, tip: 2, good: 3 }
  return { stars, headline, findings: findings.sort((a, b) => order[a.kind] - order[b.kind]).map(({ kind, text }) => ({ kind, text })) }
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} és ${xs[xs.length - 1]}`)

/** Sorozatok izomcsoportonként egy sablonban. */
function setsPerMuscle(t: Tpl, exById: ExById) {
  const m = new Map<string, number>()
  for (const te of t.template_exercises) {
    const e = exById(te.exercise_id)
    if (isStrength(e)) m.set(e!.muscle, (m.get(e!.muscle) ?? 0) + te.target_sets)
  }
  return m
}

/** Nyomó / húzó sorozatok (mozgásminták alapján). */
function pushPull(t: Tpl, exById: ExById) {
  let push = 0, pull = 0
  for (const te of t.template_exercises) {
    const e = exById(te.exercise_id)
    if (!e) continue
    const ps = patternsOf(e.name)
    if (ps.some((p) => ['h_push', 'incline_push', 'dip', 'v_push', 'chest_fly'].includes(p))) push += te.target_sets
    else if (ps.some((p) => ['h_pull', 'v_pull', 'lat_iso', 'rear_delt'].includes(p))) pull += te.target_sets
  }
  return { push, pull }
}

// ---------------------------------------------------------------
// Fejlődés az eddigi edzések alapján
// ---------------------------------------------------------------

/** Egy gyakorlat legjobb teljesítménye egy edzésen (becsült 1RM, ismétlés vagy idő). */
function bestOf(e: Exercise, sets: SessionFull['session_exercises'][number]['sets']): number | null {
  const w = workSets(sets)
  if (!w.length) return null
  const vals = w.map((s) =>
    e.tracking_type === 'weight_reps' ? e1rmCapped(s.weight_kg, s.reps) : e.tracking_type === 'reps' ? s.reps : e.tracking_type === 'time' ? s.duration_s : null,
  ).filter((v): v is number => v != null && v > 0)
  return vals.length ? Math.max(...vals) : null
}

interface Progress { sessions: number; pct: number | null; easy: number; hard: number; rated: number }

/** Az utóbbi 10 hét edzései a megadott sablonokkal: átlagos változás gyakorlatonként, és a nehézség-jelölések. */
export function progressFor(templateIds: string[], sessions: SessionFull[], exById: ExById): Progress {
  const since = Date.now() - 70 * 864e5
  const own = sessions.filter((s) => s.template_id && templateIds.includes(s.template_id) && Date.parse(s.started_at) >= since)
    .sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at))
  const series = new Map<string, number[]>()
  let easy = 0, hard = 0, rated = 0
  for (const s of own)
    for (const se of s.session_exercises) {
      const e = exById(se.exercise_id)
      if (!e) continue
      if (se.rating) { rated++; if (se.rating === 'easy') easy++; if (se.rating === 'hard') hard++ }
      const b = bestOf(e, se.sets)
      if (b != null) series.set(e.id, [...(series.get(e.id) ?? []), b])
    }
  const changes = [...series.values()].filter((v) => v.length >= 2).map((v) => {
    const k = Math.max(1, Math.floor(v.length / 2))
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
    const first = avg(v.slice(0, k)), last = avg(v.slice(-k))
    return (last - first) / first
  })
  const pct = changes.length ? (changes.reduce((a, b) => a + b, 0) / changes.length) * 100 : null
  return { sessions: own.length, pct, easy, hard, rated }
}

function progressFindings(p: Progress, out: (Finding & { w?: number })[]): number {
  let penalty = 0
  if (p.sessions >= 2 && p.pct != null) {
    if (p.pct >= 1.5) out.push({ kind: 'good', text: `Fejlődsz: az utóbbi ${p.sessions} edzésen átlagosan +${p.pct.toFixed(0)}% a gyakorlatokban.` })
    else if (p.sessions >= 4) {
      out.push({ kind: 'tip', text: `Az utóbbi ${p.sessions} edzésen alig változtak a súlyok és ismétlések. Emelj kis lépésekben (1–2,5 kg vagy +1 ismétlés), vagy cserélj le egy-két gyakorlatot.` })
      penalty += 0.5
    }
  }
  if (p.rated >= 6) {
    if (p.easy / p.rated >= 0.6) out.push({ kind: 'tip', text: 'A gyakorlatokat többnyire könnyűnek jelölted: ideje súlyt emelni.' })
    else if (p.hard / p.rated >= 0.6) out.push({ kind: 'tip', text: 'Többnyire nehéznek jelölted: maradj a mostani súlynál, amíg minden ismétlés tisztán megy.' })
  }
  return penalty
}

// ---------------------------------------------------------------
// Sablon (egy edzés) értékelése
// ---------------------------------------------------------------

/** null, ha nincs mit értékelni (üres vagy csak kardió). */
export function reviewTemplate(t: Tpl, exById: ExById, sessions: SessionFull[] = []): Review | null {
  const items = [...t.template_exercises].sort((a, b) => a.position - b.position)
  const strength = items.filter((te) => isStrength(exById(te.exercise_id)))
  if (!strength.length) return null
  const out: (Finding & { w?: number })[] = []
  let penalty = 0
  const total = strength.reduce((a, te) => a + te.target_sets, 0)
  const minutes = Math.round(total * 2.5 + 10)

  if (total < 8) { out.push({ kind: 'low', text: `Kevés a munkasorozat (${total}). Egy edzésen 12–25 sorozat a hatékony tartomány.` }); penalty += 1 }
  else if (total > 30) { out.push({ kind: 'high', text: `Sok a sorozat (${total}, kb. ${minutes} perc). A vége felé már fáradtan, kevés haszonnal dolgozol; vegyél ki 1–2 gyakorlatot.` }); penalty += 1 }
  else if (total > 26) { out.push({ kind: 'high', text: `Elég hosszú edzés (${total} sorozat, kb. ${minutes} perc).` }); penalty += 0.5 }
  else out.push({ kind: 'good', text: `Jó terjedelem: ${total} munkasorozat, kb. ${minutes} perc.` })

  if (strength.length < 3) { out.push({ kind: 'low', text: 'Kevés a gyakorlat; 4–7 gyakorlat ad változatos terhelést.' }); penalty += 0.5 }
  if (strength.length > 9) { out.push({ kind: 'high', text: `${strength.length} gyakorlat sok egy edzésre: inkább kevesebb, de több sorozattal.` }); penalty += 0.5 }

  const over = [...setsPerMuscle(t, exById)].filter(([m, n]) => n > perSessionMax(m))
  if (over.length) {
    out.push({ kind: 'high', text: `${list(over.map(([m, n]) => `${m}: ${n}`))} sorozat egy edzésen. Kb. ${perSessionMax(over[0][0])} fölött kicsi a plusz haszon, oszd el két napra.` })
    penalty += 0.5
  }

  // összetett gyakorlat izolált után
  const compound = (te: TemplateExercise) => patternsOf(exById(te.exercise_id)!.name).some((p) => PATTERNS[p].compound)
  const firstIso = strength.findIndex((te) => !compound(te))
  const lateCompound = firstIso >= 0 ? strength.slice(firstIso + 1).find(compound) : undefined
  if (lateCompound) { out.push({ kind: 'tip', text: `A nagy, összetett gyakorlatokat (pl. ${exById(lateCompound.exercise_id)!.name}) tedd előre, amíg friss vagy.` }); penalty += 0.5 }

  const ids = items.map((te) => te.exercise_id)
  if (new Set(ids).size < ids.length) { out.push({ kind: 'tip', text: 'Ugyanaz a gyakorlat kétszer szerepel; inkább adj neki több sorozatot.' }); penalty += 0.25 }

  const highReps = strength.filter((te) => exById(te.exercise_id)?.tracking_type === 'weight_reps' && (te.target_reps ?? 0) > 20)
  if (highReps.length) out.push({ kind: 'tip', text: '20 ismétlés fölött súlyos gyakorlatnál inkább emelj súlyt, 6–15 ismétlés a leghatékonyabb.' })

  penalty += progressFindings(progressFor([t.id], sessions, exById), out)
  return finish(penalty, out)
}

// ---------------------------------------------------------------
// Heti terv értékelése
// ---------------------------------------------------------------

export interface PlanDayLite { weekday: number; template: Tpl | undefined }

export interface PlanStats { perMuscle: Map<string, number>; days: number }

export function planStats(days: PlanDayLite[], exById: ExById): PlanStats {
  const perMuscle = new Map<string, number>()
  for (const d of days) if (d.template) for (const [m, n] of setsPerMuscle(d.template, exById)) perMuscle.set(m, (perMuscle.get(m) ?? 0) + n)
  return { perMuscle, days: days.filter((d) => d.template).length }
}

export function reviewPlan(days: PlanDayLite[], exById: ExById, sessions: SessionFull[] = []): Review | null {
  const used = days.filter((d) => d.template && d.template.template_exercises.length).sort((a, b) => a.weekday - b.weekday)
  if (!used.length) return null
  const out: (Finding & { w?: number })[] = []
  let penalty = 0
  const { perMuscle } = planStats(used, exById)
  const dayMuscles = used.map((d) => ({ wd: d.weekday, m: setsPerMuscle(d.template!, exById) }))

  // heti sorozatszám
  const missing = MAJOR.filter((m) => !perMuscle.get(m))
  if (missing.length) { out.push({ kind: 'low', text: `Kimarad: ${list([...missing])}. Egy kiegyensúlyozott hétben minden fő izomcsoport szerepel.` }); penalty += Math.min(2, missing.length * 0.75) }
  const low = COUNTED.filter((m) => perMuscle.get(m) && perMuscle.get(m)! < weeklyTarget(m).min)
  const high = COUNTED.filter((m) => (perMuscle.get(m) ?? 0) > weeklyTarget(m).max + 4)
  if (low.length) { out.push({ kind: 'low', text: `Kevés heti sorozat: ${list(low.map((m) => `${m} ${perMuscle.get(m)} (ajánlott ${weeklyTarget(m).min}+)`))}.` }); penalty += Math.min(1, low.length * 0.5) }
  if (high.length) { out.push({ kind: 'high', text: `Sok heti sorozat: ${list(high.map((m) => `${m} ${perMuscle.get(m)} (max. ~${weeklyTarget(m).max})`))}. Ennyit már nehéz kipihenni.` }); penalty += Math.min(1, high.length * 0.5) }
  if (!missing.length && !low.length && !high.length) out.push({ kind: 'good', text: 'A heti sorozatszám minden izomcsoportnál az ajánlott tartományban van.' })

  // gyakoriság: fő izmok hetente kétszer
  const once = MAJOR.filter((m) => perMuscle.get(m) && dayMuscles.filter((d) => (d.m.get(m) ?? 0) >= 3).length < 2)
  if (used.length >= 3 && once.length) { out.push({ kind: 'tip', text: `${list([...once])}: hetente csak egyszer kap komoly terhelést. Heti kétszer, kisebb adagokban hatékonyabb.` }); penalty += 0.5 }
  else if (used.length >= 3 && !missing.length) out.push({ kind: 'good', text: 'A fő izmok hetente legalább kétszer kapnak terhelést.' })

  // regeneráció: ugyanaz az izom egymás utáni napokon
  const byWd = new Map(dayMuscles.map((d) => [d.wd, d.m]))
  const clashes: string[] = []
  for (const d of dayMuscles) {
    const next = byWd.get((d.wd % 7) + 1)
    if (!next) continue
    for (const m of MAJOR) if ((d.m.get(m) ?? 0) >= 5 && (next.get(m) ?? 0) >= 5 && !clashes.includes(m)) clashes.push(m)
  }
  if (clashes.length) { out.push({ kind: 'high', text: `${list(clashes)} két egymást követő napon is erősen dolgozik. Ugyanannak az izomnak ~48 óra pihenő kell; rendezd át a napokat.` }); penalty += 0.75 }

  // pihenőnapok
  const wds = new Set(used.map((d) => d.weekday))
  let run = 0, maxRun = 0
  for (let i = 1; i <= 14; i++) { run = wds.has(((i - 1) % 7) + 1) ? run + 1 : 0; maxRun = Math.max(maxRun, run) }
  if (used.length >= 7) { out.push({ kind: 'high', text: 'Nincs pihenőnap. Hetente legalább egy teljes pihenő kell a regenerálódáshoz.' }); penalty += 1 }
  else if (maxRun >= 4) { out.push({ kind: 'tip', text: `${maxRun} edzésnap jön egymás után; egy közbeiktatott pihenőnap segít a regenerálódásban.` }); penalty += 0.5 }
  else if (!clashes.length) out.push({ kind: 'good', text: 'Jól elosztott edzés- és pihenőnapok.' })

  // nyomó / húzó egyensúly
  let push = 0, pull = 0
  for (const d of used) { const pp = pushPull(d.template!, exById); push += pp.push; pull += pp.pull }
  if (push + pull >= 10) {
    if (push > pull * 1.5) { out.push({ kind: 'tip', text: `Több a nyomó (${push}), mint a húzó (${pull}) sorozat. Egy plusz evezés vagy face pull a vállaknak is jót tesz.` }); penalty += 0.5 }
    else if (pull > push * 1.7) { out.push({ kind: 'tip', text: `Sokkal több a húzó (${pull}), mint a nyomó (${push}) sorozat.` }); penalty += 0.25 }
    else out.push({ kind: 'good', text: 'Kiegyensúlyozott nyomó / húzó arány.' })
  }

  // túl hosszú napok
  const longDays = used.filter((d) => d.template!.template_exercises.reduce((a, te) => a + (isStrength(exById(te.exercise_id)) ? te.target_sets : 0), 0) > 30)
  if (longDays.length) { out.push({ kind: 'high', text: `${longDays.length} nap 30 sorozatnál hosszabb; ezeket érdemes rövidíteni.` }); penalty += 0.5 }

  penalty += progressFindings(progressFor(used.map((d) => d.template!.id), sessions, exById), out)
  return finish(penalty, out)
}
