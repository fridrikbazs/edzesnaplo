/** Push értesítések: feliratkozás a telefonon, és küldés a Vercel /api/push függvényén át. */
import { getGroupCode, db, must } from './supabase'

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

/** Engedélykérés és feliratkozás; a feliratkozást a tag nevén elmentjük. */
export async function enablePush(memberId: string): Promise<void> {
  if (!pushSupported()) throw new Error('Ez a böngésző nem támogatja az értesítéseket.')
  if (!PUBLIC_KEY) throw new Error('Az értesítések még nincsenek beállítva (VAPID kulcs hiányzik a Vercelen).')
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Nem engedélyezted az értesítéseket. A böngésző / telefon beállításaiban tudod bekapcsolni.')
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(PUBLIC_KEY) })
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
  must(await db().from('push_subscriptions').upsert({ member_id: memberId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }, { onConflict: 'endpoint' }))
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription()
  if (!sub) return
  await db().from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}

/** Értesítés küldése tagoknak. Csendben nem csinál semmit, ha nincs beállítva. */
export async function notify(to: string[], title: string, body: string, url = '/') {
  if (!to.length) return
  try {
    await fetch('/api/push', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-group-code': getGroupCode() ?? '' },
      body: JSON.stringify({ to, title, body, url }),
    })
  } catch {
    // az értesítés nem kritikus: a meghívás az appban akkor is látszik
  }
}
