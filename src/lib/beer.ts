/**
 * Sörszámláló. Szabály (ugyanaz, mint a szerveren, api/_events.js):
 * a hét (hétfő–vasárnap) végén aki kevesebb edzést végzett, mint amennyit az aktív heti
 * terve előír, annyi kört fizet, ahány edzés hiányzik. Csak a terv létrehozása utáni napok
 * számítanak, és mindegy, melyik napon edzel: a heti darabszám a lényeg.
 * A tartozást hétfő reggel az app írja be; bárki jelölheti kifizetettnek vagy felmentheti.
 */
import { db, must } from './supabase'
import type { BeerDebt, Plan, PlanDay } from './types'

type PlanLite = Pick<Plan, 'member_id' | 'created_at'> & { plan_days: Pick<PlanDay, 'weekday'>[] }

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** A hét hétfője 0:00 (helyi idő). */
export function weekStartOf(d = new Date()) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

/** A terv szerint ezen a héten esedékes edzések száma (untilWd = a hét hányadik napjáig). */
export function plannedCount(plan: PlanLite | null | undefined, ws: Date, untilWd = 7): number {
  if (!plan) return 0
  const created = ymd(new Date(plan.created_at))
  return plan.plan_days.filter((d) => {
    if (d.weekday == null || d.weekday > untilWd) return false
    const day = new Date(ws)
    day.setDate(day.getDate() + d.weekday - 1)
    return ymd(day) >= created
  }).length
}

export interface WeekStatus { memberId: string; planned: number; dueSoFar: number; done: number; missing: number; behind: boolean }

/** A folyó hét állása tagonként. */
export function weekStatus(memberIds: string[], plans: PlanLite[], sessions: { member_id: string; started_at: string }[], now = new Date()): WeekStatus[] {
  const ws = weekStartOf(now)
  const end = ws.getTime() + 7 * 864e5
  const todayWd = ((now.getDay() + 6) % 7) + 1
  return memberIds.map((id) => {
    const plan = plans.find((p) => p.member_id === id)
    const planned = plannedCount(plan, ws)
    const dueSoFar = plannedCount(plan, ws, todayWd)
    const done = sessions.filter((s) => s.member_id === id && Date.parse(s.started_at) >= ws.getTime() && Date.parse(s.started_at) < end).length
    return { memberId: id, planned, dueSoFar, done, missing: Math.max(0, planned - done), behind: done < dueSoFar }
  })
}

export interface BeerData { debts: BeerDebt[]; plans: PlanLite[]; week: { member_id: string; started_at: string }[] }

/** null, ha a 009-es SQL még nincs lefuttatva. */
export async function fetchBeer(): Promise<BeerData | null> {
  const ws = weekStartOf()
  const [d, p, s] = await Promise.all([
    db().from('beer_debts').select('*').order('week_start', { ascending: false }).limit(300),
    db().from('plans').select('member_id, created_at, plan_days(weekday)').eq('active', true),
    db().from('sessions').select('member_id, started_at').not('finished_at', 'is', null).gte('started_at', ws.toISOString()),
  ])
  if (d.error) {
    if (/beer_debts|schema cache|does not exist/i.test(d.error.message)) return null
    throw new Error(d.error.message)
  }
  return { debts: d.data as BeerDebt[], plans: (p.data ?? []) as PlanLite[], week: (s.data ?? []) as BeerData['week'] }
}

/** Nyitott körök száma tagonként. */
export function openRounds(debts: BeerDebt[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const d of debts) if (d.status === 'open') m.set(d.member_id, (m.get(d.member_id) ?? 0) + d.rounds)
  return m
}

export async function settleDebt(id: string, status: BeerDebt['status'], by: string) {
  must(await db().from('beer_debts').update(status === 'open'
    ? { status, settled_by: null, settled_at: null }
    : { status, settled_by: by, settled_at: new Date().toISOString() }).eq('id', id))
}

export const fmtWeekRange = (weekStart: string) => {
  const [y, m, d] = weekStart.split('-').map(Number)
  const a = new Date(y, m - 1, d)
  const b = new Date(y, m - 1, d + 6)
  const f = (x: Date) => x.toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })
  return `${f(a)} – ${f(b)}`
}
