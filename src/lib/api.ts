import { withCache } from './cache'
import { db, must } from './supabase'
import type { Invite, Plan, PlanDay, SessionComment, SessionFull, SessionLike, Template, TemplateExercise } from './types'

const FULL = '*, session_exercises(*, sets(*))'

function sortFull(s: SessionFull): SessionFull {
  s.session_exercises.sort((a, b) => a.position - b.position)
  for (const se of s.session_exercises) se.sets.sort((a, b) => a.set_number - b.set_number)
  return s
}

export async function fetchSessionFull(id: string): Promise<SessionFull | null> {
  const data = must(await db().from('sessions').select(FULL).eq('id', id).maybeSingle()) as SessionFull | null
  return data ? sortFull(data) : null
}

/**
 * Befejezett edzések, a legújabbal kezdve. A Supabase egy kérésre legfeljebb 1000 sort ad,
 * ezért nagyobb limitnél 1000-esével lapozunk. signal: időkorláthoz / megszakításhoz.
 */
export async function fetchFinishedSessions(opts: { memberId?: string; limit?: number; signal?: AbortSignal } = {}): Promise<SessionFull[]> {
  const limit = opts.limit ?? 30
  const PAGE = 1000
  const out: SessionFull[] = []
  for (let from = 0; from < limit; from += PAGE) {
    const to = Math.min(limit, from + PAGE) - 1
    let q = db().from('sessions').select(FULL).not('finished_at', 'is', null)
    if (opts.memberId) q = q.eq('member_id', opts.memberId)
    q = q.order('started_at', { ascending: false }).order('id').range(from, to)
    if (opts.signal) q = q.abortSignal(opts.signal)
    const page = must(await q) as SessionFull[]
    out.push(...page)
    if (page.length < to - from + 1) break
  }
  return out.map(sortFull)
}

/** Befejezett edzések dátuma tagonként az utóbbi ~1 évből (a Főoldal sorozat-számlálójához, kis lekérdezés). */
export async function fetchSessionDates(): Promise<{ member_id: string; started_at: string }[]> {
  const since = new Date(Date.now() - 400 * 864e5).toISOString()
  const out: { member_id: string; started_at: string }[] = []
  for (let from = 0; from < 10000; from += 1000) {
    const page = must(await db().from('sessions').select('member_id, started_at').not('finished_at', 'is', null).gte('started_at', since)
      .order('started_at', { ascending: false }).order('id').range(from, from + 999)) as { member_id: string; started_at: string }[]
    out.push(...page)
    if (page.length < 1000) break
  }
  return out
}

/** Futó edzések most (élő „edz most” jelzéshez): az utolsó 4 órában indított, még be nem fejezett edzések. */
export async function fetchLiveSessions(): Promise<{ id: string; member_id: string; name: string; started_at: string }[]> {
  const since = new Date(Date.now() - 4 * 3600_000).toISOString()
  return must(await db().from('sessions').select('id, member_id, name, started_at').is('finished_at', null).gte('started_at', since)
    .order('started_at', { ascending: false }))
}

export async function fetchActiveSession(memberId: string) {
  const data = must(
    await db().from('sessions').select('id, name, started_at').eq('member_id', memberId).is('finished_at', null)
      .order('started_at', { ascending: false }).limit(1),
  )
  return data[0] ?? null
}

// ---------------------------------------------------------------
// Lájkok és kommentek
// ---------------------------------------------------------------

export interface Social { likes: SessionLike[]; comments: Pick<SessionComment, 'id' | 'session_id' | 'member_id'>[] }

/** Az edzések lájkjai és kommentjei. Ha a 004-es SQL még nincs lefuttatva, üreset ad. */
export async function fetchSocial(sessionIds: string[]): Promise<Social> {
  if (!sessionIds.length) return { likes: [], comments: [] }
  const [l, c] = await Promise.all([
    db().from('session_likes').select('*').in('session_id', sessionIds),
    db().from('session_comments').select('id, session_id, member_id').in('session_id', sessionIds),
  ])
  if (l.error || c.error) return { likes: [], comments: [] }
  return { likes: l.data as SessionLike[], comments: c.data as Social['comments'] }
}

export async function setLike(sessionId: string, memberId: string, liked: boolean) {
  if (liked) must(await db().from('session_likes').upsert({ session_id: sessionId, member_id: memberId }, { onConflict: 'session_id,member_id', ignoreDuplicates: true }))
  else must(await db().from('session_likes').delete().eq('session_id', sessionId).eq('member_id', memberId))
}

export async function fetchComments(sessionId: string): Promise<SessionComment[]> {
  return must(await db().from('session_comments').select('*').eq('session_id', sessionId).order('created_at'))
}

export async function addComment(sessionId: string, memberId: string, body: string): Promise<SessionComment> {
  return must(await db().from('session_comments').insert({ session_id: sessionId, member_id: memberId, body }).select('*').single())
}

export async function deleteComment(id: string) {
  must(await db().from('session_comments').delete().eq('id', id))
}

export interface Activity { kind: 'like' | 'comment'; session_id: string; session_name: string; member_id: string; body?: string; created_at: string }

/** Mások reakciói a saját edzéseimre, a megadott időpont óta. */
export async function fetchActivity(memberId: string, since: string): Promise<Activity[]> {
  const [l, c] = await Promise.all([
    db().from('session_likes').select('session_id, member_id, created_at, sessions!inner(name, member_id)')
      .eq('sessions.member_id', memberId).neq('member_id', memberId).gt('created_at', since).order('created_at', { ascending: false }).limit(20),
    db().from('session_comments').select('session_id, member_id, body, created_at, sessions!inner(name, member_id)')
      .eq('sessions.member_id', memberId).neq('member_id', memberId).gt('created_at', since).order('created_at', { ascending: false }).limit(20),
  ])
  if (l.error || c.error) return []
  type R = { session_id: string; member_id: string; created_at: string; body?: string; sessions: { name: string } }
  const map = (kind: Activity['kind']) => (r: R): Activity => ({ kind, session_id: r.session_id, session_name: r.sessions.name, member_id: r.member_id, body: r.body, created_at: r.created_at })
  return [...(l.data as unknown as R[]).map(map('like')), ...(c.data as unknown as R[]).map(map('comment'))]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
}

// ---------------------------------------------------------------
// Sablonok és heti terv
// ---------------------------------------------------------------

export type TemplateFull = Template & { template_exercises: TemplateExercise[] }

export async function fetchTemplates(): Promise<TemplateFull[]> {
  return withCache('templates', async () => must(await db().from('templates').select('*, template_exercises(*)').order('name')))
}

export type PlanFull = Plan & { plan_days: PlanDay[] }

/** A tag aktív heti terve (gyorsítótárazva). null, ha nincs, vagy ha a 004-es SQL még nincs lefuttatva. */
export async function fetchPlan(memberId: string): Promise<PlanFull | null> {
  try {
    return await withCache(`plan.${memberId}`, async () => {
      const rows = must<PlanFull[]>(await db().from('plans').select('*, plan_days(*)').eq('member_id', memberId).eq('active', true)
        .order('created_at', { ascending: false }).limit(1))
      const p = rows[0] ?? null
      p?.plan_days.sort((a, b) => (a.weekday ?? 9) - (b.weekday ?? 9) || a.position - b.position)
      return p
    })
  } catch {
    return null
  }
}

/** A tag összes heti terve (az aktív elöl). null, ha a 004-es SQL még nincs lefuttatva. */
export async function fetchPlans(memberId: string): Promise<PlanFull[] | null> {
  try {
    return await withCache(`plans.${memberId}`, async () => {
      const rows = must<PlanFull[]>(await db().from('plans').select('*, plan_days(*)').eq('member_id', memberId).order('created_at'))
      for (const p of rows) p.plan_days.sort((a, b) => (a.weekday ?? 9) - (b.weekday ?? 9) || a.position - b.position)
      return rows.sort((a, b) => Number(b.active) - Number(a.active))
    })
  } catch {
    return null
  }
}

/** Egy terv aktívvá tétele (a többi inaktív lesz). */
export async function activatePlan(memberId: string, planId: string) {
  must(await db().from('plans').update({ active: false }).eq('member_id', memberId).neq('id', planId))
  must(await db().from('plans').update({ active: true }).eq('id', planId))
}

/** A tag edzései két időpont között (naptárhoz, könnyű lekérdezés). */
export async function fetchSessionsBetween(memberId: string, from: Date, to: Date) {
  return must<{ id: string; name: string; started_at: string; template_id: string | null }[]>(
    await db().from('sessions').select('id, name, started_at, template_id').eq('member_id', memberId).not('finished_at', 'is', null)
      .gte('started_at', from.toISOString()).lt('started_at', to.toISOString()).order('started_at'),
  )
}

// ---------------------------------------------------------------
// Meghívások közös edzésre
// ---------------------------------------------------------------

/** A tag által küldött és neki szóló meghívások (tegnaptól előre). null, ha a 006-os SQL még nincs lefuttatva. */
export async function fetchInvites(memberId: string): Promise<Invite[] | null> {
  const since = new Date(Date.now() - 12 * 3600e3).toISOString()
  const r = await db().from('invites').select('*').or(`from_member.eq.${memberId},to_member.eq.${memberId}`)
    .order('starts_at').limit(200)
  if (r.error) return null
  return (r.data as Invite[]).filter((i) => (i.proposed_at && i.proposed_at >= since) || i.starts_at >= since)
}

export async function createInvites(rows: Pick<Invite, 'from_member' | 'to_member' | 'template_id' | 'title' | 'starts_at' | 'note'>[]) {
  must(await db().from('invites').insert(rows))
}

export async function updateInvite(id: string, patch: Partial<Invite>) {
  must(await db().from('invites').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id))
}

export async function deleteInvite(id: string) {
  must(await db().from('invites').delete().eq('id', id))
}
