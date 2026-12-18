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

/** Engedélykérés és feliratkozás; a feliratkozást a tag nevén elmentjük. */
export async function enablePush(memberId: string, step: (s: string) => void = () => {}): Promise<void> {
  if (!pushSupported()) throw new Error('Ez a böngésző nem támogatja az értesítéseket.')
  if (!PUBLIC_KEY) throw new Error('Az értesítések még nincsenek beállítva (VAPID kulcs hiányzik a Vercelen).')
  step('Engedélyezd az értesítéseket a felugró kérdésnél (Chrome-ban lehet, hogy csak egy kis harang ikon jelenik meg a címsorban).')
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Nem engedélyezted az értesítéseket. Chrome: a címsor melletti ikon (vagy hosszan nyomva az app ikonját: Alkalmazásinfó) → Értesítések → Engedélyezés, utána próbáld újra.')
  step('Feliratkozás…')
  const reg = await withTimeout(navigator.serviceWorker.ready, 10000, 'Az app háttérfolyamata (service worker) nem indult el. Zárd be teljesen az appot, nyisd meg újra, és próbáld újra.')
  let sub = await reg.pushManager.getSubscription()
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
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
  const { error } = await db().from('push_subscriptions').upsert({ member_id: memberId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }, { onConflict: 'endpoint' })
  if (error) {
    if (/push_subscriptions|schema cache|does not exist/i.test(error.message)) throw new Error('Hiányzik az adatbázis frissítés: futtasd le a 006_invites_push.sql-t a Supabase-ben.')
    throw new Error(error.message)
  }
}

export async function disablePush(): Promise<void> {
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
]

/** Értesítési beállítás mentése (a tag összes eszközére érvényes). */
export async function saveNotifyPrefs(memberId: string, prefs: Partial<Record<NotifyKind, boolean>>) {
  const { error } = await db().from('members').update({ notify_prefs: prefs }).eq('id', memberId)
  if (error) {
    if (/notify_prefs|schema cache|column/i.test(error.message)) throw new Error('Ehhez futtasd le a 009_beer_notify.sql-t a Supabase-ben.')
    throw new Error(error.message)
  }
}
