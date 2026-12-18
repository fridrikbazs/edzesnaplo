/**
 * Heti összefoglaló: elvégzett vs tervezett edzések, munkasorozatok, volumen az előző
 * 4 hét átlagához képest, és hány gyakorlatban lett jobb az eredmény. Ebből egy
 * egyszavas besorolás (Kevés / Jó / Tökéletes) és egy-két mondatos értékelés.
 */
import { e1rmCapped, workSets } from './format'
import { sessionVolume } from './stats'
import type { Exercise, SessionFull } from './types'

export type WeekGrade = 'rest' | 'low' | 'good' | 'perfect'
export const GRADE_LABEL: Record<WeekGrade, string> = { rest: 'Pihenő hét', low: 'Kevés', good: 'Jó', perfect: 'Tökéletes' }

export interface WeekSummary {
  grade: WeekGrade
  done: number
  planned: number | null // a héten (vagy eddig) tervezett edzések
  plannedTotal: number | null
  sets: number
  volumePct: number | null
  improved: string[]
  text: string
  verdict: string
}

const DAY = 864e5
const bestOf = (e: Exercise, se: SessionFull['session_exercises'][number]) => {
  const w = workSets(se.sets)
  const v = w.map((s) => (e.tracking_type === 'weight_reps' ? e1rmCapped(s.weight_kg, s.reps) : e.tracking_type === 'reps' ? s.reps : e.tracking_type === 'time' ? s.duration_s : null))
    .filter((x): x is number => x != null && x > 0)
  return v.length ? Math.max(...v) : null
}

/**
 * @param weekStart a hét hétfője 0:00
 * @param plannedWeekdays az aktív terv edzésnapjai (1 = hétfő), ha van terv
 */
export function summarizeWeek(all: SessionFull[], memberId: string, exById: (id: string) => Exercise | undefined, weekStart: Date, plannedWeekdays: number[] | null, now = new Date()): WeekSummary {
  const start = weekStart.getTime()
  const end = start + 7 * DAY
  const current = now.getTime() < end
  const mine = all.filter((s) => s.member_id === memberId)
  const week = mine.filter((s) => { const t = Date.parse(s.started_at); return t >= start && t < end })
  const before = mine.filter((s) => { const t = Date.parse(s.started_at); return t >= start - 28 * DAY && t < start })

  const done = week.length
  const sets = week.reduce((a, s) => a + s.session_exercises.reduce((b, se) => b + workSets(se.sets).length, 0), 0)
  const vol = week.reduce((a, s) => a + sessionVolume(s), 0)
  const avgVol = before.reduce((a, s) => a + sessionVolume(s), 0) / 4
  const avgSessions = before.length / 4

  // tervezett: az aktív terv napjai; a folyó héten csak a mai napig esedékesek számítanak
  const todayWd = ((now.getDay() + 6) % 7) + 1
  const plannedTotal = plannedWeekdays?.length ? plannedWeekdays.length : avgSessions >= 1 ? Math.round(avgSessions) : null
  const planned = plannedWeekdays?.length
    ? (current ? plannedWeekdays.filter((d) => d <= todayWd).length : plannedWeekdays.length)
    : plannedTotal && current ? Math.min(plannedTotal, Math.ceil((plannedTotal * todayWd) / 7)) : plannedTotal

  // fejlődés: a héten jobb eredmény, mint előtte bármikor (gyakorlatonként)
  const bestBefore = new Map<string, number>()
  for (const s of mine) if (Date.parse(s.started_at) < start)
    for (const se of s.session_exercises) { const e = exById(se.exercise_id); const b = e && bestOf(e, se); if (b) bestBefore.set(se.exercise_id, Math.max(bestBefore.get(se.exercise_id) ?? 0, b)) }
  const improved = new Set<string>()
  for (const s of week) for (const se of s.session_exercises) {
    const e = exById(se.exercise_id)
    const b = e && bestOf(e, se)
    if (e && b && bestBefore.has(e.id) && b > bestBefore.get(e.id)! * 1.005) improved.add(e.name)
  }

  const volumePct = avgVol > 0 && vol > 0 ? ((vol - avgVol) / avgVol) * 100 : null
  const ratio = planned ? done / planned : done > 0 ? 1 : 0

  let grade: WeekGrade
  if (done === 0 && (!planned || planned === 0)) grade = 'rest'
  else if (ratio < 0.6) grade = 'low'
  else if (ratio >= 1 && (improved.size > 0 || (volumePct != null && volumePct >= 0))) grade = 'perfect'
  else grade = 'good'

  const parts: string[] = []
  parts.push(planned != null && plannedTotal != null
    ? `${done}/${plannedTotal} edzés${current && plannedTotal > done ? `, még ${plannedTotal - done} hátra` : ''}`
    : `${done} edzés`)
  if (sets) parts.push(`${sets} munkasorozat`)
  if (volumePct != null) parts.push(`volumen ${volumePct >= 0 ? '+' : ''}${volumePct.toFixed(0)}% a 4 heti átlaghoz`)
  const text = parts.join(' · ')

  const imp = [...improved]
  const impText = imp.length ? ` Fejlődtél: ${imp.slice(0, 3).join(', ')}${imp.length > 3 ? ` és még ${imp.length - 3}` : ''}.` : ''
  const verdict = {
    rest: current ? 'Még nem volt edzés ezen a héten.' : 'Pihenő hét volt; egy-egy könnyebb hét belefér, utána érdemes visszaállni a ritmusba.',
    low: `Kevesebb edzés, mint tervezted.${impText || ' '} ${current ? 'A hét hátralévő részében még pótolhatod.' : 'Ha sokszor kimarad, lehet, hogy kevesebb, de biztos nap reálisabb.'}`,
    good: `Jó ütem.${impText || ' Tartsd a ritmust, és próbálj egy-egy gyakorlatban kicsit emelni.'}`,
    perfect: `Minden tervezett edzés megvolt.${impText || ' A volumen is rendben.'}`,
  }[grade].trim()

  return { grade, done, planned, plannedTotal, sets, volumePct, improved: imp, text, verdict }
}
