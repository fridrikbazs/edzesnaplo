/**
 * Deload (pihentető) hét javaslat: ha a fő gyakorlatoknál hetek óta nem nő a becsült 1RM,
 * egy könnyebb hét (kevesebb sorozat, ~10%-kal kisebb súly) után általában újra megindul a fejlődés.
 */
import { e1rm, workSets } from './format'
import type { Exercise, SessionFull } from './types'

const DAY = 864e5
const KEY = 'edzesnaplo.deload'

export interface Stalled { ex: Exercise; best: number; recent: number; weeks: number }
export interface DeloadAdvice { stalled: Stalled[]; checked: number }

interface DeloadState { start: string; until: string; dismissedUntil?: string }
function read(): DeloadState | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null }
}

/** Fut-e most deload hét (a felhasználó indította, 7 napig tart). */
export function deloadActive(now = Date.now()): boolean {
  const s = read()
  return !!s?.until && Date.parse(s.until) > now && !!s.start
}
export function startDeload(now = new Date()) {
  localStorage.setItem(KEY, JSON.stringify({ start: now.toISOString(), until: new Date(now.getTime() + 7 * DAY).toISOString() }))
}
export function stopDeload() {
  const s = read()
  localStorage.setItem(KEY, JSON.stringify({ ...s, until: new Date().toISOString() }))
}
/** „Most nem” – két hétig nem kérdez újra. */
export function dismissDeload(now = Date.now()) {
  const s = read() ?? { start: '', until: '' }
  localStorage.setItem(KEY, JSON.stringify({ ...s, dismissedUntil: new Date(now + 14 * DAY).toISOString() }))
}

/** Deload alatt: a munkasúly kb. 90%, a súlylépcsőre lefelé kerekítve. */
export function deloadWeight(w: number, step: number) {
  return Math.max(0, Math.floor((w * 0.9) / step) * step)
}

/**
 * Stagnálás: a gyakorlatot az utolsó 5 hétből legalább 3 héten csinálta, van korábbi előzménye
 * (3–9 héttel ezelőtt), és az utolsó 3 hét legjobb becsült 1RM-je nem haladja meg a korábbi csúcsot.
 * Javaslat, ha legalább 2 fő gyakorlat így áll, és ezek a vizsgáltak legalább fele.
 */
export function deloadAdvice(sessions: SessionFull[], memberId: string, exById: (id: string) => Exercise | undefined, now = Date.now()): DeloadAdvice | null {
  const s = read()
  if (s?.dismissedUntil && Date.parse(s.dismissedUntil) > now) return null
  if (s?.start && now - Date.parse(s.start) < 42 * DAY) return null // 6 héten belül volt már

  const per = new Map<string, { weeks: Set<number>; recent: number; before: number }>()
  for (const x of sessions) {
    if (x.member_id !== memberId || !x.finished_at) continue
    const age = (now - Date.parse(x.started_at)) / DAY
    if (age > 63) continue
    const week = Math.floor(age / 7)
    for (const se of x.session_exercises) {
      const ex = exById(se.exercise_id)
      if (!ex || ex.tracking_type !== 'weight_reps') continue
      const best = Math.max(0, ...workSets(se.sets).map((w) => e1rm(w.weight_kg, w.reps) ?? 0))
      if (!best) continue
      const p = per.get(ex.id) ?? { weeks: new Set(), recent: 0, before: 0 }
      if (week < 5) p.weeks.add(week)
      if (age < 21) p.recent = Math.max(p.recent, best)
      else p.before = Math.max(p.before, best)
      per.set(ex.id, p)
    }
  }
  const checked: Stalled[] = []
  const stalled: Stalled[] = []
  for (const [id, p] of per) {
    if (p.weeks.size < 3 || !p.before || !p.recent) continue
    const item = { ex: exById(id)!, best: p.before, recent: p.recent, weeks: p.weeks.size }
    checked.push(item)
    if (p.recent <= p.before * 1.005) stalled.push(item)
  }
  if (stalled.length < 2 || stalled.length < checked.length / 2) return null
  return { stalled: stalled.sort((a, b) => b.best - a.best), checked: checked.length }
}
