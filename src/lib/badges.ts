/**
 * Sorozat (streak) és jelvények: a befejezett edzésekből számolva, a telefonon.
 * Semmit nem tárolunk hozzá, így a régi edzések után is azonnal megvannak.
 */
import { weekKey } from './format'
import { sessionKm, sessionVolume, weekStreak } from './stats'
import type { Exercise, SessionFull } from './types'

export { weekStreak }

export interface Badge {
  id: string
  title: string
  desc: string
  /** megszerezve-e */
  earned: boolean
  /** haladás a következő fokozatig (0–1), ha még nincs meg */
  progress?: number
  /** pl. „12 / 25” */
  progressText?: string
  icon: 'dumbbell' | 'flame' | 'footprints' | 'weight' | 'sunrise' | 'moon' | 'calendar'
}

/** Fokozatos jelvény: a legmagasabb elért fokozat, és a következő haladása. */
function tiered(id: string, value: number, tiers: number[], title: (t: number) => string, desc: (t: number) => string, icon: Badge['icon'], fmt = (v: number) => String(Math.floor(v))): Badge[] {
  const out: Badge[] = []
  const reached = tiers.filter((t) => value >= t)
  // a fokozatokból csak a legmagasabb elért látszik, hogy ne legyen zsúfolt
  const top = reached.at(-1)
  if (top != null) out.push({ id: `${id}-${top}`, title: title(top), desc: desc(top), earned: true, icon })
  const next = tiers.find((t) => value < t)
  if (next != null) out.push({ id: `${id}-${next}`, title: title(next), desc: desc(next), earned: false, progress: Math.min(1, value / next), progressText: `${fmt(value)} / ${fmt(next)}`, icon })
  return out
}

export function memberBadges(all: SessionFull[], memberId: string, exById: (id: string) => Exercise | undefined, now = new Date()): Badge[] {
  const mine = all.filter((s) => s.member_id === memberId && s.finished_at)
  const count = mine.length
  const streak = weekStreak(mine, memberId, now)
  // a valaha elért leghosszabb sorozat
  const weeks = [...new Set(mine.map((s) => weekKey(s.started_at)))].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const w of weeks) {
    const p = prev ? new Date(prev) : null
    if (p) p.setDate(p.getDate() + 7)
    run = p && weekKey(p) === w ? run + 1 : 1
    best = Math.max(best, run)
    prev = w
  }
  const km = mine.reduce((a, s) => a + sessionKm(exById)(s), 0)
  const tons = mine.reduce((a, s) => a + sessionVolume(s), 0) / 1000
  const hour = (s: SessionFull) => new Date(s.started_at).getHours()
  const early = mine.filter((s) => hour(s) < 7).length
  const late = mine.filter((s) => hour(s) >= 21).length
  const perWeek = new Map<string, number>()
  for (const s of mine) perWeek.set(weekKey(s.started_at), (perWeek.get(weekKey(s.started_at)) ?? 0) + 1)
  const busyWeek = Math.max(0, ...perWeek.values())

  const hu = (v: number) => Math.floor(v).toLocaleString('hu-HU')
  return [
    ...tiered('sessions', count, [1, 10, 25, 50, 100, 250, 500], (t) => (t === 1 ? 'Első edzés' : `${t} edzés`), (t) => (t === 1 ? 'Megvan az első rögzített edzés.' : `Összesen ${t} befejezett edzés.`), 'dumbbell', hu),
    ...tiered('streak', Math.max(best, streak), [4, 8, 12, 26, 52], (t) => `${t} hét sorozat`, (t) => `${t} egymást követő héten volt legalább egy edzés.`, 'flame'),
    ...tiered('km', km, [10, 50, 100, 250, 500, 1000], (t) => `${t} km`, (t) => `Összesen ${t} km futás / kardió távban.`, 'footprints', hu),
    ...tiered('tons', tons, [10, 50, 100, 500, 1000], (t) => `${t} tonna`, (t) => `Összesen ${t} tonna megmozgatott súly.`, 'weight', hu),
    ...tiered('busy', busyWeek, [4, 6], (t) => `${t} edzés egy héten`, (t) => `Egy héten belül ${t} edzés.`, 'calendar'),
    ...tiered('early', early, [5], () => 'Korán kelő', () => '5 edzés reggel 7 előtt kezdve.', 'sunrise'),
    ...tiered('late', late, [5], () => 'Éjszakai bagoly', () => '5 edzés este 9 után kezdve.', 'moon'),
  ]
}
