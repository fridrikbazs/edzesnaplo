/** Push értesítések: feliratkozás a telefonon, és küldés a Vercel /api/push függvényén át. */
import { getGroupCode, db } from './supabase'
import type { NotifyKind } from './types'

const PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export const pushConfigured = Boolean(PUBLIC_KEY)

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** iPhone-on csak a kezdőképernyőre tett appból működik. */
export const isIosBrowser = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone)

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

function withTimeout<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(msg)), ms))])
}

const WANT = 'edzesnaplo.push.wanted'

const ANDROID_HELP = /iphone|ipad|ipod/i.test(typeof navigator !== 'undefined' ? navigator.userAgent : '')
  ? 'Nem jelent meg az engedélykérés. iPhone-on: Beállítások → Értesítések → SportSörKör → Értesítések engedélyezése, majd zárd be és nyisd meg újra az appot, és nyomd meg újra a gombot.'
  : 'Nem jelent meg az engedélykérés (a Chrome néha elrejti). Engedélyezd kézzel: nyomd hosszan az app ikonját → Alkalmazásinfó (ⓘ) → Értesítések → mindent engedélyez. Ha ott már engedélyezve van: Chrome → Beállítások → Webhelybeállítások → Értesítések, kapcsold ki a „Halkabb üzenetküldés”-t, és ha az oldal a Letiltva listában van, engedélyezd. Utána zárd be teljesen az appot, nyisd meg újra, és nyomd meg újra a gombot.'

function sameKey(sub: PushSubscription): boolean {
  const k = sub.options?.applicationServerKey
  if (!k || !PUBLIC_KEY) return true // nem tudjuk ellenőrizni
  const a = new Uint8Array(k)
  const b = b64ToBytes(PUBLIC_KEY.trim())
  return a.length === b.length && a.every((x, i) => x === b[i])
}

async function saveSubscription(memberId: string, sub: PushSubscription) {
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
  const { error } = await db().from('push_subscriptions').upsert({ member_id: memberId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }, { onConflict: 'endpoint' })
  if (error) {
    if (/push_subscriptions|schema cache|does not exist/i.test(error.message)) throw new Error('Hiányzik az adatbázis frissítés: futtasd le a 006_invites_push.sql-t a Supabase-ben.')
    throw new Error(error.message)
  }
}

/**
 * App indításkor: ha ezen az eszközön be van kapcsolva az értesítés, ellenőrzi és megjavítja.
 * - régi (kulcscsere előtti) feliratkozás helyett újat kér
 * - elveszett feliratkozást pótol, ha az engedély megvan
 * - a szerveren a jelenlegi taghoz menti (ha közben máshoz tartozott, vagy kitörlődött)
 */
export async function repairPush(memberId: string): Promise<void> {
  if (!pushSupported() || !PUBLIC_KEY || Notification.permission !== 'granted') return
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) return
  let sub = await reg.pushManager.getSubscription()
  if (sub && !sameKey(sub)) {
    await sub.unsubscribe().catch(() => {})
    sub = null
  }
  if (!sub) {
    if (localStorage.getItem(WANT) !== '1') return
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(PUBLIC_KEY.trim()) })
  }
  localStorage.setItem(WANT, '1')
  await saveSubscription(memberId, sub)
}

export interface PushTestResult {
  sent: number
  failed: number
  results: { service: string; ok: boolean; status?: number; error?: string; mine: boolean }[]
  diag?: { configured: boolean; pairOk: boolean; clientKeyMatches: boolean | null; subject: string; subjectSet: boolean }
  error?: string
}

/** Tesztüzenet a saját összes eszközre, eszközönkénti eredménnyel és a szerver beállításának ellenőrzésével. */
export async function testPush(memberId: string): Promise<PushTestResult> {
  const sub = await currentSubscription().catch(() => null)
  const res = await fetch('/api/push', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-group-code': getGroupCode() ?? '' },
    body: JSON.stringify({ to: [memberId], test: true, clientKey: PUBLIC_KEY ?? '' }),
  })
  const j = await res.json().catch(() => ({ error: `A szerver nem válaszolt rendesen (${res.status}).` }))
  if (!res.ok && !j.diag) throw new Error(j.error || `Hiba (${res.status})`)
  const mineId = sub?.endpoint
  return { sent: j.sent ?? 0, failed: j.failed ?? 0, diag: j.diag, error: j.error,
    results: (j.results ?? []).map((r: { endpoint?: string } & PushTestResult['results'][number]) => ({ ...r, mine: Boolean(mineId && r.endpoint === mineId) })) }
}

/** Az automatikus értesítések időzítőjének állapota (016 SQL). */
export interface ReminderStatus {
  scheduled: boolean
  active: boolean
  last_run: string | null
  last_run_status: string | null
  last_run_message: string | null
  last_http: string | null
  last_http_status: number | null
  last_http_message: string | null
}

/** Egy mondat arról, működik-e az időzítő; a tesztüzenet ezt nem próbálja ki, mert közvetlenül megy. */
export async function reminderHealth(now = Date.now()): Promise<{ ok: boolean; text: string }> {
  const { data, error } = await db().rpc('reminder_status')
  if (error) {
    if (/reminder_status|schema cache/i.test(error.message)) return { ok: false, text: 'Az időzítő nem ellenőrizhető: futtasd le a 016_reminder_check.sql-t a Supabase-ben.' }
    return { ok: false, text: `Az időzítő állapota nem olvasható: ${error.message}` }
  }
  const s = data as ReminderStatus
  const hm = (iso: string) => new Date(iso).toLocaleString('hu-HU', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  const fix = 'Futtasd le újra a 016_reminder_check.sql-t a Supabase-ben.'
  if (!s.scheduled || !s.active) return { ok: false, text: `Az időzítő nincs bekapcsolva. ${fix}` }
  if (!s.last_run) return { ok: false, text: 'Az időzítő be van állítva, de még nem futott. 10 percenként indul, nézd meg kicsit később.' }
  if (now - Date.parse(s.last_run) > 30 * 60e3) return { ok: false, text: `Az időzítő leállt, utoljára ekkor futott: ${hm(s.last_run)}. ${fix}` }
  if (s.last_run_status === 'failed') return { ok: false, text: `Az időzítő hibára futott: ${s.last_run_message ?? ''}` }
  if (!s.last_http || now - Date.parse(s.last_http) > 30 * 60e3) return { ok: false, text: 'Az időzítő fut, de az app szervere nem válaszol neki.' }
  if (s.last_http_status !== 200 || s.last_http_message?.includes('"errors"'))
    return { ok: false, text: `Az automatikus küldés hibát jelzett (${s.last_http_status ?? 'nincs válasz'}): ${s.last_http_message ?? ''}` }
  return { ok: true, text: `Az automatikus értesítések időzítője működik, utoljára ekkor futott: ${hm(s.last_http)}.` }
}

/** Engedélykérés és feliratkozás; a feliratkozást a tag nevén elmentjük. */
export async function enablePush(memberId: string, step: (s: string) => void = () => {}): Promise<void> {
  if (!pushSupported()) throw new Error('Ez a böngésző nem támogatja az értesítéseket.')
  if (!PUBLIC_KEY) throw new Error('Az értesítések még nincsenek beállítva (VAPID kulcs hiányzik a Vercelen).')
  if (Notification.permission !== 'granted') {
    step('Engedélyezd az értesítéseket a felugró kérdésnél.')
    // telepített appban a Chrome néha csendben elnyeli a kérdést (nincs címsor, ahol a harang megjelenne):
    // ilyenkor ne várjunk örökké, hanem mondjuk meg, hol lehet kézzel engedélyezni
    const perm = await withTimeout(Notification.requestPermission(), 12000, ANDROID_HELP).catch((e) => {
      throw new Error((e as Error).message === ANDROID_HELP ? ANDROID_HELP : (e as Error).message)
    })
    if (perm !== 'granted') throw new Error(`Nem engedélyezted az értesítéseket. ${ANDROID_HELP}`)
  }
  step('Feliratkozás…')
  const reg = await withTimeout(navigator.serviceWorker.ready, 10000, 'Az app háttérfolyamata (service worker) nem indult el. Zárd be teljesen az appot, nyisd meg újra, és próbáld újra.')
  let sub = await reg.pushManager.getSubscription()
  if (sub && !sameKey(sub)) { await sub.unsubscribe().catch(() => {}); sub = null }
  if (!sub) {
    try {
      sub = await withTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(PUBLIC_KEY.trim()) }), 20000, 'A push szolgáltatás nem válaszolt. Nézd meg, hogy van-e net, és próbáld újra.')
    } catch (e) {
      const m = (e as Error).message
      if (/applicationServerKey|InvalidAccessError|not valid/i.test(m) || (e as Error).name === 'InvalidAccessError')
        throw new Error('A Vercelen megadott VITE_VAPID_PUBLIC_KEY hibás (pl. szóköz vagy hiányzó karakter került bele). Másold be újra a kulcsfájlból, és redeployolj.')
      throw e
    }
  }
  await saveSubscription(memberId, sub)
  localStorage.setItem(WANT, '1')
}

export async function disablePush(): Promise<void> {
  localStorage.removeItem(WANT)
  const sub = await currentSubscription()
  if (!sub) return
  await db().from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}

/**
 * Értesítés küldése tagoknak. Csendben nem csinál semmit, ha nincs beállítva.
 * A kind szerint a szerver kihagyja azokat, akik az adott típust kikapcsolták.
 */
export async function notify(to: string[], title: string, body: string, url = '/', kind: NotifyKind = 'invite') {
  if (!to.length) return
  try {
    await fetch('/api/push', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-group-code': getGroupCode() ?? '' },
      body: JSON.stringify({ to, title, body, url, kind }),
    })
  } catch {
    // az értesítés nem kritikus: a meghívás az appban akkor is látszik
  }
}

export const NOTIFY_KINDS: { kind: NotifyKind; label: string; hint: string }[] = [
  { kind: 'invite', label: 'Edzésmeghívások', hint: 'meghívás, válasz, új időpont' },
  { kind: 'reminder', label: 'Emlékeztetők', hint: 'reggel 7-kor, kezdés előtt 1 órával, este ha elmaradt' },
  { kind: 'activity', label: 'Csapattársak edzései', hint: 'ki mikor végzett, új rekordok' },
  { kind: 'social', label: 'Lájk és komment', hint: 'reakciók a saját edzéseidre' },
  { kind: 'beer', label: 'Sörszámláló', hint: 'ki tartozik körrel, ki fizette ki' },
  { kind: 'weekly', label: 'Heti összefoglaló', hint: 'hétfő reggel a múlt hét számai' },
  { kind: 'fun', label: 'Ugratások és motiváció', hint: '„Ma egy kondi? 👀”, heti állás, kész a heti terv, SörKör mikor? (hetente pár darab)' },
]

/** A beállítások csoportjai a Profilban: közösségi, személyes, szórakoztató. */
export const NOTIFY_GROUPS: { id: string; label: string; hint: string; kinds: NotifyKind[] }[] = [
  { id: 'community', label: 'Közösségi', hint: 'mit csinál a csapat', kinds: ['invite', 'activity', 'social', 'beer'] },
  { id: 'personal', label: 'Személyes', hint: 'a saját edzéseid és terved', kinds: ['reminder', 'weekly'] },
  { id: 'fun', label: 'Szórakoztató', hint: 'ugratás és motiváció, hetente pár darab', kinds: ['fun'] },
]

/** Értesítési beállítás mentése (a tag összes eszközére érvényes). */
export async function saveNotifyPrefs(memberId: string, prefs: Partial<Record<NotifyKind, boolean>>) {
  const { error } = await db().from('members').update({ notify_prefs: prefs }).eq('id', memberId)
  if (error) {
    if (/notify_prefs|schema cache|column/i.test(error.message)) throw new Error('Ehhez futtasd le a 009_beer_notify.sql-t a Supabase-ben.')
    throw new Error(error.message)
  }
}
