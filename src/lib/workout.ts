/**
 * Az edzés helyi (offline is működő) állapota. Edzés közben minden itt változik
 * azonnal, a szerverre pedig az outbox viszi fel a módosításokat.
 */
import { useSyncExternalStore } from 'react'
import { enqueue, hasPendingFor, onDrained } from './outbox'
import { fetchSessionFull } from './api'
import type { SetValues } from './progression'
import type { Exercise, Rating, SessionFull, Template, TemplateExercise, WorkoutSet } from './types'

/** Helyi sorozat: az `auto` jelzi, hogy az értéket a „Mint legutóbb” töltötte ki, még nem erősítették meg. */
export type DraftSet = WorkoutSet & { auto?: boolean }
export type DraftExercise = Omit<SessionFull['session_exercises'][number], 'sets'> & {
  sets: DraftSet[]
  /** Sablonból jövő célérték (csak helyben, tippnek). */
  target?: { reps: number | null; kg: number | null }
  /** az ajánlott értékeket már beírtuk (csak helyben) */
  recApplied?: boolean
}
export type Draft = Omit<SessionFull, 'session_exercises'> & { session_exercises: DraftExercise[] }

const PREFIX = 'edzesnaplo.draft.'
const mem = new Map<string, Draft | null>()
const listeners = new Set<() => void>()

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
      })

export function getDraft(id: string): Draft | null {
  if (!mem.has(id)) {
    try {
      const raw = localStorage.getItem(PREFIX + id)
      mem.set(id, raw ? (JSON.parse(raw) as Draft) : null)
    } catch {
      mem.set(id, null)
    }
  }
  return mem.get(id) ?? null
}

function put(d: Draft) {
  mem.set(d.id, d)
  try {
    localStorage.setItem(PREFIX + d.id, JSON.stringify(d))
  } catch {
    // tárhely tele: memóriában megvan
  }
  for (const l of listeners) l()
}

function drop(id: string) {
  mem.set(id, null)
  localStorage.removeItem(PREFIX + id)
  for (const l of listeners) l()
}

export function allDrafts(): Draft[] {
  const out: Draft[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k?.startsWith(PREFIX)) {
      const d = getDraft(k.slice(PREFIX.length))
      if (d) out.push(d)
    }
  }
  return out
}

/** A tag folyamatban lévő (helyben tárolt) edzése. */
export function localActive(memberId: string): Draft | null {
  return allDrafts().filter((d) => d.member_id === memberId && !d.finished_at)
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))[0] ?? null
}

/** Befejezett, már feltöltött edzések helyi példányát eltakarítjuk. */
function cleanup() {
  for (const d of allDrafts()) if (d.finished_at && !hasPendingFor(d.id)) drop(d.id)
}
onDrained(cleanup)

export function useDraft(id: string): Draft | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => getDraft(id),
  )
}

/** Betölti az edzést: a helyi példány az elsődleges, ha nincs, a szerverről. */
export async function loadDraft(id: string): Promise<Draft | null> {
  const local = getDraft(id)
  if (local) return local
  const s = await fetchSessionFull(id)
  if (!s) return null
  if (!s.finished_at) put(s)
  return s
}

const stripSet = ({ auto: _a, ...s }: DraftSet) => s
const hasValues = (x: WorkoutSet) => x.reps != null || x.distance_m != null || x.duration_s != null
const seRow = (se: DraftExercise) => ({ id: se.id, session_id: se.session_id, exercise_id: se.exercise_id, position: se.position, notes: se.notes })

function emptySet(seId: string, n: number, from?: Partial<WorkoutSet>, auto = false): DraftSet {
  return {
    id: newId(),
    session_exercise_id: seId,
    set_number: n,
    reps: from?.reps ?? null,
    weight_kg: from?.weight_kg ?? null,
    distance_m: from?.distance_m ?? null,
    duration_s: from?.duration_s ?? null,
    is_warmup: from?.is_warmup ?? false,
    done: false,
    ...(auto ? { auto: true } : {}),
  }
}

export type TemplateWithExercises = Template & { template_exercises: TemplateExercise[] }

/** Új edzés indítása helyben (net nélkül is). */
export function startLocalSession(memberId: string, opts: {
  template?: TemplateWithExercises
  exercise?: Exercise
  repeat?: SessionFull
} = {}): string {
  const id = newId()
  const name = opts.template?.name ?? opts.exercise?.name ?? opts.repeat?.name ?? 'Edzés'
  const d: Draft = {
    id,
    member_id: memberId,
    template_id: opts.template?.id ?? opts.repeat?.template_id ?? null,
    name,
    started_at: new Date().toISOString(),
    finished_at: null,
    notes: null,
    session_exercises: [],
  }
  const addSE = (exerciseId: string, sets: (seId: string) => DraftSet[], target?: DraftExercise['target']) => {
    const seId = newId()
    d.session_exercises.push({ id: seId, session_id: id, exercise_id: exerciseId, position: d.session_exercises.length, notes: null, sets: sets(seId), target })
  }
  if (opts.template) {
    for (const te of [...opts.template.template_exercises].sort((a, b) => a.position - b.position))
      addSE(te.exercise_id, (seId) => Array.from({ length: Math.max(1, te.target_sets) }, (_, k) => emptySet(seId, k + 1)),
        { reps: te.target_reps, kg: te.target_weight_kg })
  } else if (opts.repeat) {
    for (const se of opts.repeat.session_exercises)
      addSE(se.exercise_id, (seId) => {
        const src = se.sets.filter((x) => x.done)
        return (src.length ? src : [undefined]).map((x, k) => emptySet(seId, k + 1, x, Boolean(x)))
      })
  } else if (opts.exercise) {
    addSE(opts.exercise.id, (seId) => [emptySet(seId, 1)])
  }
  put(d)
  const { session_exercises, ...session } = d
  enqueue({ kind: 'insert', table: 'sessions', rows: [session], sessionId: id })
  if (session_exercises.length) {
    enqueue({ kind: 'insert', table: 'session_exercises', rows: session_exercises.map(seRow), sessionId: id })
    enqueue({ kind: 'insert', table: 'sets', rows: session_exercises.flatMap((se) => se.sets.map(stripSet)), sessionId: id })
  }
  return id
}

function mutate(id: string, fn: (d: Draft) => Draft) {
  const d = getDraft(id)
  if (!d) return
  put(fn(structuredClone(d)))
}

export function addExercise(sessionId: string, exerciseId: string) {
  mutate(sessionId, (d) => {
    const seId = newId()
    const se: DraftExercise = { id: seId, session_id: sessionId, exercise_id: exerciseId, position: d.session_exercises.length, notes: null, sets: [emptySet(seId, 1)] }
    d.session_exercises.push(se)
    enqueue({ kind: 'insert', table: 'session_exercises', rows: [seRow(se)], sessionId })
    enqueue({ kind: 'insert', table: 'sets', rows: se.sets.map(stripSet), sessionId })
    return d
  })
}

export function removeExercise(sessionId: string, seId: string) {
  mutate(sessionId, (d) => {
    d.session_exercises = d.session_exercises.filter((x) => x.id !== seId)
    enqueue({ kind: 'delete', table: 'session_exercises', ids: [seId], sessionId })
    return d
  })
}

export function addSet(sessionId: string, seId: string) {
  mutate(sessionId, (d) => {
    const se = d.session_exercises.find((x) => x.id === seId)
    if (!se) return d
    const last = se.sets.at(-1)
    const s = emptySet(seId, (last?.set_number ?? 0) + 1, last && last.done ? { ...last, is_warmup: false } : undefined)
    se.sets.push(s)
    enqueue({ kind: 'insert', table: 'sets', rows: [stripSet(s)], sessionId })
    return d
  })
}

export function updateSet(sessionId: string, setId: string, patch: Partial<WorkoutSet>) {
  mutate(sessionId, (d) => {
    for (const se of d.session_exercises)
      for (const s of se.sets)
        if (s.id === setId) {
          Object.assign(s, patch)
          delete s.auto
        }
    return d
  })
  enqueue({ kind: 'update', table: 'sets', ids: [setId], patch, sessionId })
}

/**
 * A sorozatba beírt értékek a következő, még el nem végzett és nem kézzel kitöltött
 * sorozatok alapértékei lesznek (automatikus kitöltésként, amit a „Milyen most?” is módosíthat).
 */
export function propagateValues(sessionId: string, setId: string) {
  mutate(sessionId, (d) => {
    for (const se of d.session_exercises) {
      const i = se.sets.findIndex((s) => s.id === setId)
      if (i < 0) continue
      const src = se.sets[i]
      if (src.is_warmup || !hasValues(src)) return d
      const v = { reps: src.reps, weight_kg: src.weight_kg, distance_m: src.distance_m, duration_s: src.duration_s }
      for (const s of se.sets.slice(i + 1)) {
        if (s.done || s.is_warmup || (!s.auto && hasValues(s))) continue
        Object.assign(s, v, { auto: true })
        enqueue({ kind: 'update', table: 'sets', ids: [s.id], patch: { ...v }, sessionId })
      }
    }
    return d
  })
}

export function removeSet(sessionId: string, setId: string) {
  mutate(sessionId, (d) => {
    for (const se of d.session_exercises) se.sets = se.sets.filter((s) => s.id !== setId)
    return d
  })
  enqueue({ kind: 'delete', table: 'sets', ids: [setId], sessionId })
}

/** „Mint legutóbb”: a sorozatok számát és értékeit a legutóbbi alkalomhoz igazítja (még nem pipálja ki). */
export function fillFromPrevious(sessionId: string, seId: string, prev: WorkoutSet[]) {
  if (!prev.length) return
  mutate(sessionId, (d) => {
    const se = d.session_exercises.find((x) => x.id === seId)
    if (!se) return d
    const inserts: DraftSet[] = []
    prev.forEach((p, i) => {
      const values = { reps: p.reps, weight_kg: p.weight_kg, distance_m: p.distance_m, duration_s: p.duration_s, is_warmup: p.is_warmup }
      const s = se.sets[i]
      if (!s) {
        const n = emptySet(seId, (se.sets.at(-1)?.set_number ?? 0) + 1, values, true)
        se.sets.push(n)
        inserts.push(n)
      } else if (!s.done) {
        Object.assign(s, values, { auto: true })
        enqueue({ kind: 'update', table: 'sets', ids: [s.id], patch: values, sessionId })
      }
    })
    if (inserts.length) enqueue({ kind: 'insert', table: 'sets', rows: inserts.map(stripSet), sessionId })
    return d
  })
}

/**
 * Ajánlott értékek beírása a még el nem végzett sorozatokba. A felhasználó által
 * beírt értékekhez nem nyúl. expand: ha csak egy üres sorozat van, annyit hoz létre, ahány az ajánlásban van.
 */
export function applyValues(sessionId: string, seId: string, values: SetValues[], expand = false) {
  mutate(sessionId, (d) => {
    const se = d.session_exercises.find((x) => x.id === seId)
    if (!se) return d
    se.recApplied = true
    const canExpand = expand && se.sets.length <= 1 && !se.sets.some((x) => x.done || (!x.auto && hasValues(x)))
    const inserts: DraftSet[] = []
    values.forEach((v, i) => {
      const s = se.sets[i]
      if (!s) {
        if (!canExpand) return
        const n = emptySet(seId, (se.sets.at(-1)?.set_number ?? 0) + 1, v, true)
        se.sets.push(n)
        inserts.push(n)
        return
      }
      if (s.done || (!s.auto && hasValues(s))) return
      Object.assign(s, v, { auto: true })
      enqueue({ kind: 'update', table: 'sets', ids: [s.id], patch: { ...v }, sessionId })
    })
    if (inserts.length) enqueue({ kind: 'insert', table: 'sets', rows: inserts.map(stripSet), sessionId })
    return d
  })
}

/** Nehézség-értékelés egy gyakorlatra (könnyű / megfelelő / nehéz). */
export function rateExercise(sessionId: string, seId: string, rating: Rating | null) {
  mutate(sessionId, (d) => {
    const se = d.session_exercises.find((x) => x.id === seId)
    if (se) se.rating = rating
    return d
  })
  enqueue({ kind: 'update', table: 'session_exercises', ids: [seId], patch: { rating }, sessionId })
}

/**
 * Gyakorlat cseréje (pl. foglalt a gép). Ha még nincs kész sorozat, egyszerűen kicseréli;
 * ha van, a kész sorozatok maradnak a régi gyakorlatnál, a hátralévők átkerülnek az újhoz.
 */
export function swapExercise(sessionId: string, seId: string, newExerciseId: string) {
  mutate(sessionId, (d) => {
    const idx = d.session_exercises.findIndex((x) => x.id === seId)
    if (idx < 0) return d
    const se = d.session_exercises[idx]
    const done = se.sets.filter((s) => s.done)
    const open = se.sets.filter((s) => !s.done)
    const cleared = { reps: null, weight_kg: null, distance_m: null, duration_s: null }
    if (!done.length) {
      se.exercise_id = newExerciseId
      se.target = undefined
      se.recApplied = false
      se.rating = null
      se.sets = se.sets.map((s) => ({ ...s, ...cleared, auto: undefined }))
      enqueue({ kind: 'update', table: 'session_exercises', ids: [se.id], patch: { exercise_id: newExerciseId }, sessionId })
      if (se.sets.length) enqueue({ kind: 'update', table: 'sets', ids: se.sets.map((s) => s.id), patch: cleared, sessionId })
      return d
    }
    const newSeId = newId()
    const count = Math.max(1, open.length)
    const ne: DraftExercise = {
      id: newSeId, session_id: sessionId, exercise_id: newExerciseId, position: se.position + 1, notes: null,
      sets: Array.from({ length: count }, (_, k) => emptySet(newSeId, k + 1)),
    }
    se.sets = done
    d.session_exercises.splice(idx + 1, 0, ne)
    d.session_exercises.forEach((x, i) => (x.position = i))
    if (open.length) enqueue({ kind: 'delete', table: 'sets', ids: open.map((s) => s.id), sessionId })
    enqueue({ kind: 'insert', table: 'session_exercises', rows: [seRow(ne)], sessionId })
    enqueue({ kind: 'insert', table: 'sets', rows: ne.sets.map(stripSet), sessionId })
    for (const x of d.session_exercises.slice(idx + 2))
      enqueue({ kind: 'update', table: 'session_exercises', ids: [x.id], patch: { position: x.position }, sessionId })
    return d
  })
}

/**
 * Befejezés helyben: a kézzel kitöltött, de ki nem pipált sorozatok is késznek számítanak,
 * az üresek törlődnek. Az ajánlással kitöltött, ki nem pipált sorozatok csak includeAuto esetén maradnak.
 * false, ha egyetlen kész sorozat sincs.
 */
export function finishLocal(sessionId: string, includeAuto = false): boolean {
  const d = getDraft(sessionId)
  if (!d) return false
  const counts = (x: DraftSet) => x.done || ((includeAuto || !x.auto) && hasValues(x))
  const all = d.session_exercises.flatMap((se) => se.sets)
  if (!all.some(counts)) return false
  const toMark = all.filter((x) => !x.done && counts(x)).map((x) => x.id)
  const empty = all.filter((x) => !counts(x)).map((x) => x.id)
  const next = structuredClone(d)
  for (const se of next.session_exercises) {
    se.sets = se.sets.filter(counts).map((s) => ({ ...s, done: true, auto: undefined }))
    se.sets.forEach((s, i) => (s.set_number = i + 1))
  }
  const emptyEx = next.session_exercises.filter((se) => !se.sets.length).map((se) => se.id)
  next.session_exercises = next.session_exercises.filter((se) => se.sets.length)
  next.finished_at = new Date().toISOString()
  put(next)
  if (toMark.length) enqueue({ kind: 'update', table: 'sets', ids: toMark, patch: { done: true }, sessionId })
  if (empty.length) enqueue({ kind: 'delete', table: 'sets', ids: empty, sessionId })
  if (emptyEx.length) enqueue({ kind: 'delete', table: 'session_exercises', ids: emptyEx, sessionId })
  enqueue({ kind: 'update', table: 'sessions', ids: [sessionId], patch: { finished_at: next.finished_at }, sessionId })
  return true
}

/** Ajánlással kitöltött, de ki nem pipált sorozatok száma. */
export function pendingAutoSets(sessionId: string): number {
  return getDraft(sessionId)?.session_exercises.flatMap((se) => se.sets).filter((x) => x.auto && !x.done && hasValues(x)).length ?? 0
}

export function discardLocal(sessionId: string) {
  drop(sessionId)
  enqueue({ kind: 'delete', table: 'sessions', ids: [sessionId], sessionId })
}
