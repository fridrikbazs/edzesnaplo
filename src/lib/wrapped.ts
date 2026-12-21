/**
 * Év végi összefoglaló („Wrapped”): egy tag évének számai, kedvencei, rekordjai és a csapatban elfoglalt helye.
 */
import { e1rmCapped, workSets } from './format'
import { sessionVolume } from './stats'
import type { Exercise, Member, SessionFull } from './types'

export interface Wrapped {
  year: number
  workouts: number
  hours: number
  activeDays: number
  tonnes: number
  km: number
  runs: number
  longestRunKm: number
  sets: number
  reps: number
  topExercises: { name: string; sets: number }[]
  bestGain: { name: string; from: number; to: number; pct: number } | null
  heaviest: { name: string; kg: number } | null
  favDay: string | null
  timeType: { label: string; text: string } | null
  bestMonth: { name: string; workouts: number } | null
  longestStreakWeeks: number
  personality: { title: string; text: string }
  team: { rank: number; of: number; leaderboard: { name: string; color: string; workouts: number; me: boolean }[]; totalWorkouts: number; totalTonnes: number; totalKm: number }
}

const DAYS = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat']
const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december']

function weekNo(d: Date) {
  const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return Math.round(x.getTime() / (7 * 864e5))
}

function kmOf(s: SessionFull, exById: (id: string) => Exercise | undefined) {
  let m = 0
  for (const se of s.session_exercises) if (exById(se.exercise_id)?.tracking_type === 'distance_time') for (const x of workSets(se.sets)) m += Number(x.distance_m) || 0
  return m / 1000
}

export function buildWrapped(all: SessionFull[], me: Member, members: Member[], exById: (id: string) => Exercise | undefined, year: number): Wrapped {
  const inYear = all.filter((s) => s.finished_at && new Date(s.started_at).getFullYear() === year)
  const mine = inYear.filter((s) => s.member_id === me.id).sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at))

  const hours = mine.reduce((a, s) => a + Math.min(4 * 3600e3, Date.parse(s.finished_at!) - Date.parse(s.started_at)), 0) / 3600e3
  const activeDays = new Set(mine.map((s) => new Date(s.started_at).toDateString())).size
  const tonnes = mine.reduce((a, s) => a + sessionVolume(s), 0) / 1000
  const runList = mine.map((s) => kmOf(s, exById)).filter((k) => k > 0)
  const km = runList.reduce((a, b) => a + b, 0)

  // gyakorlatok: sorozatszám, legnagyobb súly, becsült 1RM első és legjobb értéke
  const per = new Map<string, { name: string; sets: number; first: number | null; best: number; maxKg: number }>()
  let sets = 0
  let reps = 0
  for (const s of mine) for (const se of s.session_exercises) {
    const e = exById(se.exercise_id)
    if (!e) continue
    const w = workSets(se.sets)
    sets += w.length
    reps += w.reduce((a, x) => a + (x.reps ?? 0), 0)
    const p = per.get(e.id) ?? { name: e.name, sets: 0, first: null, best: 0, maxKg: 0 }
    p.sets += w.length
    if (e.tracking_type === 'weight_reps') {
      const top = Math.max(0, ...w.map((x) => e1rmCapped(x.weight_kg, x.reps) ?? 0))
      if (top > 0) { if (p.first == null) p.first = top; p.best = Math.max(p.best, top) }
      p.maxKg = Math.max(p.maxKg, ...w.map((x) => Number(x.weight_kg) || 0))
    }
    per.set(e.id, p)
  }
  const list = [...per.values()]
  const topExercises = list.filter((p) => p.sets > 0 && !/futás|futópad/i.test(p.name)).sort((a, b) => b.sets - a.sets).slice(0, 5).map((p) => ({ name: p.name, sets: p.sets }))
  const gains = list.filter((p) => p.first && p.best > p.first && p.sets >= 6).map((p) => ({ name: p.name, from: Math.round(p.first!), to: Math.round(p.best), pct: Math.round(((p.best - p.first!) / p.first!) * 100) }))
  const bestGain = gains.sort((a, b) => b.pct - a.pct)[0] ?? null
  const hv = list.filter((p) => p.maxKg > 0).sort((a, b) => b.maxKg - a.maxKg)[0]

  // szokások: kedvenc nap, napszak, legerősebb hónap
  const dayCount = new Array(7).fill(0)
  const hourBuckets = { morning: 0, midday: 0, evening: 0, night: 0 }
  const monthCount = new Array(12).fill(0)
  for (const s of mine) {
    const d = new Date(s.started_at)
    dayCount[d.getDay()]++
    monthCount[d.getMonth()]++
    const h = d.getHours()
    if (h < 10) hourBuckets.morning++
    else if (h < 15) hourBuckets.midday++
    else if (h < 20) hourBuckets.evening++
    else hourBuckets.night++
  }
  const favIdx = dayCount.indexOf(Math.max(...dayCount))
  const topBucket = (Object.entries(hourBuckets) as [keyof typeof hourBuckets, number][]).sort((a, b) => b[1] - a[1])[0]
  const TIME: Record<keyof typeof hourBuckets, { label: string; text: string }> = {
    morning: { label: 'Korai madár', text: 'Edzéseid nagy része 10 óra előtt kezdődött. Amíg mások ébredeztek, te már kész voltál.' },
    midday: { label: 'Ebédszünet-harcos', text: 'Délben edzettél a legszívesebben. Az ebéd várhat, a sorozat nem.' },
    evening: { label: 'Munka utáni gőzös', text: 'A legtöbbször délután és este jöttél. A nap stresszét a súlyokon hagytad.' },
    night: { label: 'Éjjeli bagoly', text: 'Este 8 után is gyakran edzettél. A terem csendje a tiéd volt.' },
  }
  const bm = monthCount.indexOf(Math.max(...monthCount))

  // leghosszabb hetente edzős sorozat
  const weeks = [...new Set(mine.map((s) => weekNo(new Date(s.started_at))))].sort((a, b) => a - b)
  let longest = 0
  let run = 0
  for (let i = 0; i < weeks.length; i++) { run = i > 0 && weeks[i] === weeks[i - 1] + 1 ? run + 1 : 1; longest = Math.max(longest, run) }

  // személyiség
  const runShare = mine.length ? runList.length / mine.length : 0
  const personality =
    runShare > 0.6 ? { title: 'A Futógép', text: 'A cipőd többet látott, mint a súlyzók. Kilométerekben mérted az évet.' }
    : runShare > 0.25 ? { title: 'A Hibrid', text: 'Súly és futás egyensúlyban: erős vagy és bírod a távot is.' }
    : sets / Math.max(1, mine.length) > 22 ? { title: 'A Volumenkirály', text: 'Edzésenként rengeteg sorozat. Nálad a „még egy” sosem az utolsó.' }
    : bestGain && bestGain.pct >= 20 ? { title: 'A Rakéta', text: `Látványosan erősödtél: ${bestGain.name} +${bestGain.pct}%.` }
    : longest >= 8 ? { title: 'A Kitartó', text: `${longest} hétig egyetlen hetet sem hagytál ki. Ez a következetesség ereje.` }
    : { title: 'Az Alapozó', text: 'Ez az év az alapokról szólt. A következő már ezekre épül!' }

  // csapat
  const board = members.map((m) => ({ name: m.name, color: m.color, workouts: inYear.filter((s) => s.member_id === m.id).length, me: m.id === me.id }))
    .sort((a, b) => b.workouts - a.workouts)
  const rank = board.findIndex((b) => b.me) + 1

  return {
    year,
    workouts: mine.length,
    hours: Math.round(hours),
    activeDays,
    tonnes: Math.round(tonnes * 10) / 10,
    km: Math.round(km * 10) / 10,
    runs: runList.length,
    longestRunKm: Math.round(Math.max(0, ...runList) * 10) / 10,
    sets,
    reps,
    topExercises,
    bestGain,
    heaviest: hv ? { name: hv.name, kg: hv.maxKg } : null,
    favDay: mine.length ? DAYS[favIdx] : null,
    timeType: mine.length ? TIME[topBucket[0]] : null,
    bestMonth: mine.length ? { name: MONTHS[bm], workouts: monthCount[bm] } : null,
    longestStreakWeeks: longest,
    personality,
    team: {
      rank, of: board.length, leaderboard: board,
      totalWorkouts: inYear.length,
      totalTonnes: Math.round(inYear.reduce((a, s) => a + sessionVolume(s), 0) / 100) / 10,
      totalKm: Math.round(inYear.reduce((a, s) => a + kmOf(s, exById), 0)),
    },
  }
}

/** Kézzelfogható összehasonlítások. */
export function tonneCompare(t: number) {
  if (t >= 30) return `ez kb. ${Math.round(t / 6)} afrikai elefánt súlya`
  if (t >= 6) return `ez kb. ${Math.round(t / 1.4)} személyautó`
  if (t >= 1) return `ez kb. ${Math.round(t / 0.6)} zongora`
  return 'és ez még csak a kezdet'
}
export function kmCompare(km: number) {
  if (km >= 525) return 'ez messzebb van, mint Budapestről Prága'
  if (km >= 240) return 'ez több, mint Budapest–Bécs távolsága'
  if (km >= 100) return 'ez több, mint Budapestről a Balatonig'
  if (km >= 42.2) return `ez ${Math.floor(km / 42.195)} maratonnyi táv`
  if (km > 0) return `ez ${Math.round(km / 5)} darab 5 km-es kör`
  return ''
}
