/**
 * Az edzés helyi (offline is működő) állapota. Edzés közben minden itt változik
 * azonnal, a szerverre pedig az outbox viszi fel a módosításokat.
 */
import { useSyncExternalStore } from 'react'
import { normalize, toggleLink } from './superset'
import { enqueue, hasPendingFor, onDrained } from './outbox'
import { fetchSessionFull } from './api'
import type { SetValues } from './progression'
import type { Exercise, Rating, Session, SessionFull, Template, TemplateExercise, WorkoutSet } from './types'

/**
 * Helyi sorozat: az `auto` jelzi, hogy az értéket a „Mint legutóbb” töltötte ki, még nem erősítették meg.
 * A `manual` jelzi, hogy a felhasználó kézzel írt bele (akár ki is törölte): ezt az automatikus kitöltés nem írja felül.
 */
export type DraftSet = WorkoutSet & { auto?: boolean; manual?: boolean }
export type DraftExercise = Omit<SessionFull['session_exercises'][number], 'sets'> & {
  sets: DraftSet[]
  /** Sablonból jövő célérték (csak helyben, tippnek). */
  target?: { reps: number | null; kg: number | null }
  /** az ajánlott értékeket már beírtuk (csak helyben) */
  recApplied?: boolean
}
export type Draft = Omit<SessionFull, 'session_exercises'> & {
  session_exercises: DraftExercise[]
  /** befejezett edzés utólagos szerkesztése folyik (csak helyben) */
  editing?: boolean
  /** utólag felvitt (elfelejtett) edzés: már befejezettként jön létre (csak helyben) */
  retro?: boolean
}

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
  for (const d of allDrafts()) if (d.finished_at && !d.editing && !hasPendingFor(d.id)) drop(d.id)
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

const stripSet = ({ auto: _a, manual: _m, ...s }: DraftSet) => s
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
  /** utólagos felvitel: a megadott időszakra, már befejezettként (szerkesztő módban nyílik meg) */
  at?: { start: Date; end: Date }
} = {}): string {
  const id = newId()
  const name = opts.template?.name ?? opts.exercise?.name ?? opts.repeat?.name ?? 'Edzés'
  const d: Draft = {
    id,
    member_id: memberId,
    template_id: opts.template?.id ?? opts.repeat?.template_id ?? null,
    name,
    started_at: (opts.at?.start ?? new Date()).toISOString(),
    finished_at: opts.at ? opts.at.end.toISOString() : null,
    notes: null,
    session_exercises: [],
    ...(opts.at ? { editing: true, retro: true } : {}),
  }
  const addSE = (exerciseId: string, sets: (seId: string) => DraftSet[], target?: DraftExercise['target'], group?: number | null) => {
    const seId = newId()
    d.session_exercises.push({ id: seId, session_id: id, exercise_id: exerciseId, position: d.session_exercises.length, notes: null, sets: sets(seId), target, superset_group: group ?? null })
  }
  if (opts.template) {
    for (const te of [...opts.template.template_exercises].sort((a, b) => a.position - b.position))
      addSE(te.exercise_id, (seId) => Array.from({ length: Math.max(1, te.target_sets) }, (_, k) => emptySet(seId, k + 1)),
        { reps: te.target_reps, kg: te.target_weight_kg }, te.superset_group)
  } else if (opts.repeat) {
    for (const se of opts.repeat.session_exercises)
      addSE(se.exercise_id, (seId) => {
        const src = se.sets.filter((x) => x.done)
        return (src.length ? src : [undefined]).map((x, k) => emptySet(seId, k + 1, x, Boolean(x)))
      }, undefined, se.superset_group)
  } else if (opts.exercise) {
    addSE(opts.exercise.id, (seId) => [emptySet(seId, 1)])
  }
  put(d)
  const { session_exercises, editing: _e, retro: _r, ...session } = d
  // utólagos edzésről ne menjen „X most edzett” értesítés: előre lefoglaljuk a kulcsát
  if (opts.at) enqueue({ kind: 'insert', table: 'reminder_log', rows: [{ key: `fin|${id}` }], conflict: 'key', sessionId: id })
  enqueue({ kind: 'insert', table: 'sessions', rows: [session], sessionId: id })
  if (session_exercises.length) {
    enqueue({ kind: 'insert', table: 'session_exercises', rows: session_exercises.map(seRow), sessionId: id })
    enqueue({ kind: 'insert', table: 'sets', rows: session_exercises.flatMap((se) => se.sets.map(stripSet)), sessionId: id })
    const groups = normalize(session_exercises.map((x) => x.superset_group))
    session_exercises.forEach((se, i) => {
      se.superset_group = groups[i]
      if (groups[i] != null) enqueue({ kind: 'update', table: 'session_exercises', ids: [se.id], patch: { superset_group: groups[i] }, sessionId: id })
    })
    put(d)
  }
  return id
}

/**
 * Szuperszett-csoportok beállítása; csak a megváltozott sorokat küldi fel, külön frissítésként
 * (így ha a 012-es SQL még nincs lefuttatva, legfeljebb a csoportosítás nem mentődik a szerverre).
 */
function regroup(d: Draft, sessionId: string, groups: (number | null)[]) {
  d.session_exercises.forEach((se, i) => {
    const g = groups[i] ?? null
    if ((se.superset_group ?? null) === g) return
    se.superset_group = g
    enqueue({ kind: 'update', table: 'session_exercises', ids: [se.id], patch: { superset_group: g }, sessionId })
  })
}

/** Az i. és i+1. gyakorlat összekapcsolása szuperszetté / körré, vagy szétválasztása. */
export function toggleSuperset(sessionId: string, index: number) {
  mutate(sessionId, (d) => {
    regroup(d, sessionId, toggleLink(d.session_exercises.map((x) => x.superset_group), index))
    return d
  })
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

/** Gyakorlat törlése; visszaadja, amivel a „Visszavonás” helyre tudja tenni. */
export function removeExercise(sessionId: string, seId: string): (() => void) | null {
  const d = getDraft(sessionId)
  const idx = d?.session_exercises.findIndex((x) => x.id === seId) ?? -1
  if (!d || idx < 0) return null
  const removed = structuredClone(d.session_exercises[idx])
  mutate(sessionId, (d) => {
    d.session_exercises = d.session_exercises.filter((x) => x.id !== seId)
    enqueue({ kind: 'delete', table: 'session_exercises', ids: [seId], sessionId })
    regroup(d, sessionId, normalize(d.session_exercises.map((x) => x.superset_group)))
    return d
  })
  return () => mutate(sessionId, (d) => {
    d.session_exercises.splice(Math.min(idx, d.session_exercises.length), 0, removed)
    d.session_exercises.forEach((x, i) => (x.position = i))
    enqueue({ kind: 'insert', table: 'session_exercises', rows: [seRow(removed)], sessionId })
    if (removed.sets.length) enqueue({ kind: 'insert', table: 'sets', rows: removed.sets.map(stripSet), sessionId })
    for (const x of d.session_exercises) enqueue({ kind: 'update', table: 'session_exercises', ids: [x.id], patch: { position: x.position }, sessionId })
    if (removed.superset_group != null) enqueue({ kind: 'update', table: 'session_exercises', ids: [removed.id], patch: { superset_group: removed.superset_group }, sessionId })
    regroup(d, sessionId, normalize(d.session_exercises.map((x) => x.superset_group)))
    return d
  })
}

/** Gyakorlat mozgatása edzés közben (dir: -1 fel, +1 le). */
export function moveExercise(sessionId: string, seId: string, dir: -1 | 1) {
  mutate(sessionId, (d) => {
    const i = d.session_exercises.findIndex((x) => x.id === seId)
    const j = i + dir
    if (i < 0 || j < 0 || j >= d.session_exercises.length) return d
    ;[d.session_exercises[i], d.session_exercises[j]] = [d.session_exercises[j], d.session_exercises[i]]
    d.session_exercises.forEach((x, k) => (x.position = k))
    for (const x of [d.session_exercises[i], d.session_exercises[j]])
      enqueue({ kind: 'update', table: 'session_exercises', ids: [x.id], patch: { position: x.position }, sessionId })
    regroup(d, sessionId, normalize(d.session_exercises.map((x) => x.superset_group)))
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

/**
 * Bemelegítő sorozatok a munkasúlyból: nehezebb súlynál fokozatos felvezetés (40–60–80%),
 * könnyebbnél egy-két sorozat. A súlyt 2,5 kg-ra (kézisúlyzónál 1 kg-ra) kerekítjük, rúdnál min. 20 kg (üres rúd).
 */
export function warmupPlan(workKg: number, equipment: string): { reps: number; weight_kg: number }[] {
  const bar = /rúd/i.test(equipment) && !/ez/i.test(equipment)
  const step = /kézisúlyzó|kettlebell/i.test(equipment) ? 1 : 2.5
  const r = (x: number) => Math.max(bar ? 20 : step, Math.round(x / step) * step)
  if (!(workKg > 0)) return []
  const out = workKg >= 60 ? [[0.4, 8], [0.6, 5], [0.8, 3]] : workKg >= 30 ? [[0.5, 8], [0.75, 4]] : [[0.5, 10]]
  const sets = out.map(([pct, reps]) => ({ reps, weight_kg: r(workKg * pct) })).filter((x) => x.weight_kg < workKg)
  // rúdnál üres rúddal kezdünk: ha az első lépcső könnyű, azt cseréljük rá, ha nehéz, elé tesszük
  if (bar && workKg >= 60 && sets.length) {
    if (sets[0].weight_kg < 35) sets[0] = { reps: 10, weight_kg: 20 }
    else sets.unshift({ reps: 10, weight_kg: 20 })
  }
  // azonos súlyú lépcsők összevonása
  return sets.filter((x, i) => i === 0 || x.weight_kg !== sets[i - 1].weight_kg)
}

/** Bemelegítő sorozatok beszúrása a gyakorlat elejére (a sorszámuk a munkasorozatok elé kerül). */
export function addWarmups(sessionId: string, seId: string, plan: { reps: number; weight_kg: number }[]) {
  if (!plan.length) return
  mutate(sessionId, (d) => {
    const se = d.session_exercises.find((x) => x.id === seId)
    if (!se) return d
    const first = se.sets[0]?.set_number ?? 1
    const rows = plan.map((p, i) => ({ ...emptySet(seId, first - plan.length + i, { ...p, is_warmup: true }), manual: true }))
    se.sets.unshift(...rows)
    enqueue({ kind: 'insert', table: 'sets', rows: rows.map(stripSet), sessionId })
    return d
  })
}

/** typed: a felhasználó gépelte (vagy törölte) az értéket, onnantól az automatikus kitöltés nem nyúl hozzá. */
export function updateSet(sessionId: string, setId: string, patch: Partial<WorkoutSet>, typed = false) {
  mutate(sessionId, (d) => {
    for (const se of d.session_exercises)
      for (const s of se.sets)
        if (s.id === setId) {
          Object.assign(s, patch)
          delete s.auto
          if (typed) s.manual = true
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
        if (s.done || s.is_warmup || s.manual || (!s.auto && hasValues(s))) continue
        Object.assign(s, v, { auto: true })
        enqueue({ kind: 'update', table: 'sets', ids: [s.id], patch: { ...v }, sessionId })
      }
    }
    return d
  })
}

/** Sorozat törlése; visszaadja, amivel a „Visszavonás” helyre tudja tenni. */
export function removeSet(sessionId: string, setId: string): (() => void) | null {
  const d = getDraft(sessionId)
  const se = d?.session_exercises.find((x) => x.sets.some((s) => s.id === setId))
  if (!se) return null
  const idx = se.sets.findIndex((s) => s.id === setId)
  const removed = structuredClone(se.sets[idx])
  mutate(sessionId, (d) => {
    for (const se of d.session_exercises) se.sets = se.sets.filter((s) => s.id !== setId)
    return d
  })
  enqueue({ kind: 'delete', table: 'sets', ids: [setId], sessionId })
  return () => mutate(sessionId, (d) => {
    const target = d.session_exercises.find((x) => x.id === se.id)
    if (!target) return d
    target.sets.splice(Math.min(idx, target.sets.length), 0, removed)
    enqueue({ kind: 'insert', table: 'sets', rows: [stripSet(removed)], sessionId })
    return d
  })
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
        Object.assign(s, values, { auto: true, manual: undefined })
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
      if (s.done || s.manual || (!s.auto && hasValues(s))) return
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
export function finishLocal(sessionId: string, includeAuto = false, finishedAt?: string): boolean {
  const d = getDraft(sessionId)
  if (!d) return false
  const editing = Boolean(d.editing)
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
  // utólagos szerkesztésnél az eredeti befejezési idő marad
  next.finished_at = editing && d.finished_at ? d.finished_at : finishedAt ?? new Date().toISOString()
  delete next.editing
  put(next)
  if (toMark.length) enqueue({ kind: 'update', table: 'sets', ids: toMark, patch: { done: true }, sessionId })
  if (empty.length) enqueue({ kind: 'delete', table: 'sets', ids: empty, sessionId })
  if (emptyEx.length) enqueue({ kind: 'delete', table: 'session_exercises', ids: emptyEx, sessionId })
  if (!editing) enqueue({ kind: 'update', table: 'sessions', ids: [sessionId], patch: { finished_at: next.finished_at }, sessionId })
  else if (!hasPendingFor(sessionId)) cleanup()
  return true
}

/** Befejezett saját edzés megnyitása utólagos javításra (ugyanaz a naplózó képernyő). */
export async function startEdit(id: string): Promise<boolean> {
  const local = getDraft(id)
  const s = local ?? (await fetchSessionFull(id))
  if (!s || !s.finished_at) return false
  put({ ...structuredClone(s), editing: true })
  return true
}

/** Napok óta nyitva hagyott edzés lezárása: a befejezés ideje a sorozatok számából becsült (20–120 perc). */
export function finishStale(sessionId: string): boolean {
  const d = getDraft(sessionId)
  if (!d) return false
  const sets = d.session_exercises.flatMap((se) => se.sets).filter((x) => x.done || hasValues(x)).length
  const minutes = Math.min(120, Math.max(20, sets * 3))
  return finishLocal(sessionId, true, new Date(Date.parse(d.started_at) + minutes * 60_000).toISOString())
}

/** Ajánlással kitöltött, de ki nem pipált sorozatok száma. */
export function pendingAutoSets(sessionId: string): number {
  return getDraft(sessionId)?.session_exercises.flatMap((se) => se.sets).filter((x) => x.auto && !x.done && hasValues(x)).length ?? 0
}

export function discardLocal(sessionId: string) {
  drop(sessionId)
  enqueue({ kind: 'delete', table: 'sessions', ids: [sessionId], sessionId })
}

/**
 * Gyors rögzítés utólag, GPS nélkül (pl. futás): egy befejezett edzés egyetlen sorozattal.
 * Offline is működik, net esetén feltöltődik.
 */
export type RunMetrics = Partial<Pick<Session, 'avg_hr' | 'max_hr' | 'steps' | 'elevation_m' | 'source' | 'external_id'>>

/**
 * Futásadatok (pulzus, lépés, szintemelkedés) mentése egy edzéshez. Külön kérésben megy (opcionális oszlopok),
 * így ha a 014-es SQL még nincs lefuttatva, csak ez vész el, maga az edzés nem.
 */
export function saveSessionMetrics(sessionId: string, m: RunMetrics) {
  const patch = Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined))
  if (!Object.keys(patch).length) return
  const d = getDraft(sessionId)
  if (d) put({ ...d, ...patch })
  enqueue({ kind: 'update', table: 'sessions', ids: [sessionId], patch, sessionId })
}

export function logQuickSession(memberId: string, ex: Exercise, opts: { startedAt: Date; distanceM: number | null; durationS: number | null; name?: string; metrics?: RunMetrics }): string {
  const id = newId()
  const seId = newId()
  const started = opts.startedAt.toISOString()
  const finished = new Date(opts.startedAt.getTime() + (opts.durationS ?? 30 * 60) * 1000).toISOString()
  const set: DraftSet = { ...emptySet(seId, 1, { distance_m: opts.distanceM, duration_s: opts.durationS }), done: true }
  const se: DraftExercise = { id: seId, session_id: id, exercise_id: ex.id, position: 0, notes: null, sets: [set] }
  const d: Draft = { id, member_id: memberId, template_id: null, name: opts.name ?? ex.name, started_at: started, finished_at: finished, notes: null, session_exercises: [se] }
  put(d)
  const { session_exercises: _se, ...session } = d
  enqueue({ kind: 'insert', table: 'sessions', rows: [session], sessionId: id })
  enqueue({ kind: 'insert', table: 'session_exercises', rows: [seRow(se)], sessionId: id })
  enqueue({ kind: 'insert', table: 'sets', rows: [stripSet(set)], sessionId: id })
  if (opts.metrics) saveSessionMetrics(id, opts.metrics)
  return id
}
