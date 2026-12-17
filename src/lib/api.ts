import { withCache } from './cache'
import { db, must } from './supabase'
import type { Plan, PlanDay, SessionComment, SessionFull, SessionLike, Template, TemplateExercise } from './types'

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

export async function fetchFinishedSessions(opts: { memberId?: string; limit?: number } = {}): Promise<SessionFull[]> {
  let q = db().from('sessions').select(FULL).not('finished_at', 'is', null)
  if (opts.memberId) q = q.eq('member_id', opts.memberId)
  const data = must(await q.order('started_at', { ascending: false }).limit(opts.limit ?? 30)) as SessionFull[]
  return data.map(sortFull)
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
