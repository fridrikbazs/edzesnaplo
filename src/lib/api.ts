import { db, must } from './supabase'
import type { Exercise, SessionFull, Template, TemplateExercise, WorkoutSet } from './types'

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

/** Új edzés indítása, opcionálisan sablonból vagy egyetlen gyakorlattal (pl. futás). */
export async function startSession(memberId: string, opts: { template?: Template; exercise?: Exercise } = {}): Promise<string> {
  const name = opts.template?.name ?? opts.exercise?.name ?? 'Edzés'
  const session = must(
    await db().from('sessions').insert({ member_id: memberId, template_id: opts.template?.id ?? null, name }).select('id').single(),
  )
  if (opts.template) {
    const tes = must(
      await db().from('template_exercises').select('*').eq('template_id', opts.template.id).order('position'),
    ) as TemplateExercise[]
    for (const [i, te] of tes.entries()) {
      const se = must(
        await db().from('session_exercises').insert({ session_id: session.id, exercise_id: te.exercise_id, position: i }).select('id').single(),
      )
      const sets = Array.from({ length: Math.max(1, te.target_sets) }, (_, k) => ({
        session_exercise_id: se.id,
        set_number: k + 1,
      }))
      must(await db().from('sets').insert(sets))
    }
  } else if (opts.exercise) {
    await addExerciseToSession(session.id, opts.exercise.id, 0)
  }
  return session.id
}

export async function addExerciseToSession(sessionId: string, exerciseId: string, position: number) {
  const se = must(
    await db().from('session_exercises').insert({ session_id: sessionId, exercise_id: exerciseId, position }).select('id').single(),
  )
  must(await db().from('sets').insert({ session_exercise_id: se.id, set_number: 1 }))
  return se.id as string
}

export async function addSet(sessionExerciseId: string, setNumber: number, from?: Partial<WorkoutSet>) {
  return must(
    await db().from('sets').insert({
      session_exercise_id: sessionExerciseId,
      set_number: setNumber,
      reps: from?.reps ?? null,
      weight_kg: from?.weight_kg ?? null,
      distance_m: from?.distance_m ?? null,
      duration_s: from?.duration_s ?? null,
    }).select('*').single(),
  ) as WorkoutSet
}

const pending = new Set<Promise<unknown>>()

/** Megvárja a még folyamatban lévő sorozat-mentéseket. */
export async function flushPending() {
  while (pending.size) await Promise.allSettled([...pending])
}

export async function updateSet(id: string, patch: Partial<WorkoutSet>) {
  const p = Promise.resolve(db().from('sets').update(patch).eq('id', id))
  pending.add(p)
  try {
    must(await p)
  } finally {
    pending.delete(p)
  }
}

const hasValues = (x: WorkoutSet) => x.reps != null || x.distance_m != null || x.duration_s != null

/** Kész sorozat: kipipálták, vagy beírtak értéket. */
export const countsAsDone = (x: WorkoutSet) => x.done || hasValues(x)

export async function deleteSet(id: string) {
  must(await db().from('sets').delete().eq('id', id))
}

export async function deleteSessionExercise(id: string) {
  must(await db().from('session_exercises').delete().eq('id', id))
}

/**
 * Befejezés: a kitöltött, de ki nem pipált sorozatok is késznek számítanak;
 * az üres sorozatok és gyakorlatok törlődnek. Friss szerver-állapotból dolgozik.
 * false-t ad, ha egyetlen kitöltött sorozat sincs.
 */
export async function finishSession(sessionId: string): Promise<boolean> {
  await flushPending()
  const s = await fetchSessionFull(sessionId)
  if (!s) return false
  const all = s.session_exercises.flatMap((se) => se.sets)
  if (!all.some(countsAsDone)) return false
  const toMark = all.filter((x) => !x.done && hasValues(x)).map((x) => x.id)
  const empty = all.filter((x) => !countsAsDone(x)).map((x) => x.id)
  if (toMark.length) must(await db().from('sets').update({ done: true }).in('id', toMark))
  if (empty.length) must(await db().from('sets').delete().in('id', empty))
  const emptyEx = s.session_exercises.filter((se) => !se.sets.some(countsAsDone)).map((se) => se.id)
  if (emptyEx.length) must(await db().from('session_exercises').delete().in('id', emptyEx))
  must(await db().from('sessions').update({ finished_at: new Date().toISOString() }).eq('id', s.id))
  return true
}

export async function deleteSession(id: string) {
  must(await db().from('sessions').delete().eq('id', id))
}
