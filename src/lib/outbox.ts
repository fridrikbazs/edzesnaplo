/**
 * Offline mentés: minden edzés közbeni változás először helyben, egy sorba kerül,
 * és onnan megy fel a szerverre, amint van kapcsolat. A sor a localStorage-ban él,
 * így az app bezárása vagy újratöltése után is megmarad.
 */
import { useSyncExternalStore } from 'react'
import { db } from './supabase'

type Row = Record<string, unknown>

export type Op =
  | { kind: 'insert'; table: string; rows: Row[]; sessionId?: string; conflict?: string }
  | { kind: 'update'; table: string; ids: string[]; patch: Row; sessionId?: string }
  | { kind: 'delete'; table: string; ids: string[]; sessionId?: string }

const KEY = 'edzesnaplo.outbox'

function load(): Op[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Op[]
  } catch {
    return []
  }
}

let queue: Op[] = load()
let flushing = false
let retryTimer: ReturnType<typeof setTimeout> | null = null
let backoff = 0
let lastError: string | null = null
const listeners = new Set<() => void>()
let snapshot: { pending: number; error: string | null } = { pending: queue.length, error: lastError }

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(queue))
  } catch {
    // ha tele a tárhely, a memóriában még megvan
  }
  snapshot = { pending: queue.length, error: lastError }
  for (const l of listeners) l()
}

const OPTIONAL_COLUMNS = ['superset_group', 'avg_hr', 'max_hr', 'steps', 'elevation_m', 'source', 'external_id', 'rpe']
const isolated = (patch: Row) => OPTIONAL_COLUMNS.some((c) => c in patch)

/** Új művelet a sor végére. Az egymást követő frissítéseket összevonja. */
export function enqueue(op: Op) {
  // Az első elem épp feltöltés alatt lehet, ahhoz nem nyúlunk.
  const start = flushing ? 1 : 0
  // az opcionális (későbbi SQL-lel érkező) oszlopok külön kérésben mennek, hogy ha az oszlop még
  // nem létezik, csak ez a változás vesszen el, a sor beszúrása vagy más mező frissítése ne
  if (op.kind === 'update' && op.ids.length === 1 && !isolated(op.patch)) {
    const id = op.ids[0]
    for (let i = queue.length - 1; i >= start; i--) {
      const q = queue[i]
      if (q.table !== op.table) continue
      if (q.kind === 'update' && isolated(q.patch)) continue
      if (q.kind === 'insert') {
        const row = q.rows.find((r) => r.id === id)
        if (row) {
          Object.assign(row, op.patch)
          save()
          void flush()
          return
        }
      }
      if (q.kind === 'update' && q.ids.length === 1 && q.ids[0] === id) {
        Object.assign(q.patch, op.patch)
        save()
        void flush()
        return
      }
      // ha közben más művelet volt ugyanezen a soron (pl. törlés), nem vonjuk össze
      if (q.kind === 'delete' && q.ids.includes(id)) break
    }
  }
  queue.push(op)
  save()
  void flush()
}

type Result = 'ok' | 'retry' | 'drop'

function classify(res: { error: { code?: string; message: string } | null; status: number }): Result {
  if (!res.error) return 'ok'
  const { status } = res
  // nincs net / szerverhiba / túl sok kérés / jogosultság: később újra
  if (status === 0 || status >= 500 || status === 408 || status === 429 || status === 401 || status === 403) return 'retry'
  if (res.error.code === '23505') return 'ok' // már fent van
  return 'drop'
}

async function exec(op: Op): Promise<Result> {
  try {
    const t = db().from(op.table)
    const res =
      op.kind === 'insert' ? await t.upsert(op.rows, { onConflict: op.conflict ?? 'id', ignoreDuplicates: true })
      : op.kind === 'update' ? await t.update(op.patch).in('id', op.ids)
      : await t.delete().in('id', op.ids)
    const r = classify(res)
    if (r === 'drop') {
      lastError = res.error?.message ?? 'Ismeretlen hiba'
      console.warn('Kihagyott művelet', op, res.error)
    }
    return r
  } catch {
    return 'retry'
  }
}

/** Feltölti a sorban álló változásokat, sorrendben. */
export async function flush(): Promise<void> {
  if (flushing) return
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return scheduleRetry()
  flushing = true
  try {
    while (queue.length) {
      const r = await exec(queue[0])
      if (r === 'retry') {
        scheduleRetry()
        return
      }
      queue.shift()
      backoff = 0
      save()
    }
    if (lastError) {
      lastError = null
      save()
    }
    for (const fn of drainedHooks) fn()
  } finally {
    flushing = false
  }
}

function scheduleRetry() {
  if (retryTimer) return
  const delay = [2000, 5000, 10000, 20000, 30000][Math.min(backoff, 4)]
  backoff++
  retryTimer = setTimeout(() => {
    retryTimer = null
    void flush()
  }, delay)
}

const drainedHooks = new Set<() => void>()
/** Akkor hívódik, amikor a sor kiürült. */
export function onDrained(fn: () => void) {
  drainedHooks.add(fn)
  return () => drainedHooks.delete(fn)
}

/** Van-e még fel nem töltött változás az adott edzéshez. */
export function hasPendingFor(sessionId: string) {
  return queue.some((q) => q.sessionId === sessionId)
}

/** Megvárja, amíg a sor kiürül (legfeljebb timeoutMs ideig). true, ha minden fent van. */
export async function waitForSync(timeoutMs = 4000): Promise<boolean> {
  const end = Date.now() + timeoutMs
  void flush()
  while (queue.length && Date.now() < end) await new Promise((r) => setTimeout(r, 150))
  return queue.length === 0
}

export function useSyncState() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => snapshot,
  )
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    backoff = 0
    void flush()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void flush()
  })
  // induláskor feltöltjük, ami az előző alkalomról maradt
  setTimeout(() => void flush(), 500)
}
