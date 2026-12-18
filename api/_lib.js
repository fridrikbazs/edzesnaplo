// Közös segédfüggvények a Vercel függvényekhez (az _ előtag miatt nem végpont).
import * as webpush from 'web-push'

export const env = {
  url: process.env.VITE_SUPABASE_URL,
  key: process.env.VITE_SUPABASE_ANON_KEY,
  pub: process.env.VITE_VAPID_PUBLIC_KEY?.trim(),
  priv: process.env.VAPID_PRIVATE_KEY?.trim(),
  subject: process.env.VAPID_SUBJECT
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://vercel.app'),
}
export const configured = () => Boolean(env.url && env.key && env.pub && env.priv)
export const dbConfigured = () => Boolean(env.url && env.key)

export function rest(path, code, init = {}) {
  return fetch(`${env.url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: env.key,
      Authorization: `Bearer ${env.key}`,
      'x-group-code': code,
      'content-type': 'application/json',
      ...(init.headers || {}),
    },
  })
}

export async function restJson(path, code) {
  const r = await rest(path, code)
  if (!r.ok) throw new Error(`${path.split('?')[0]}: ${r.status} ${await r.text()}`)
  return r.json()
}

export async function checkCode(code) {
  const r = await rest('rpc/check_group_code', code, { method: 'POST', body: JSON.stringify({ code }) })
  return r.ok && (await r.json()) === true
}

/** Értesítés-típusok; a tag a profiljában egyenként kikapcsolhatja őket (members.notify_prefs). */
export const KINDS = ['invite', 'reminder', 'social', 'activity', 'beer', 'weekly']

/** Kiszűri azokat, akik ezt a típust kikapcsolták. Ha a 009-es SQL még nincs lefuttatva, mindenki marad. */
export async function allowed(code, ids, kind) {
  if (!kind || !KINDS.includes(kind) || !ids.length) return ids
  const r = await rest(`members?select=id,notify_prefs&id=in.(${ids.join(',')})`, code)
  if (!r.ok) return ids
  const off = new Set((await r.json()).filter((m) => m.notify_prefs && m.notify_prefs[kind] === false).map((m) => m.id))
  return ids.filter((id) => !off.has(id))
}

/**
 * Push küldése a megadott tagok összes feliratkozására. Visszaadja az elküldöttek számát.
 * msg: { title, body, url?, kind?, tag? } – a kind szerint figyelembe veszi a tagok beállításait.
 */
export async function sendPush(code, memberIds, msg) {
  const valid = [...new Set(memberIds.filter((x) => /^[0-9a-f-]{36}$/i.test(x)))]
  if (!configured()) return 0 // VAPID kulcsok nélkül csendben kihagyjuk
  const ids = await allowed(code, valid, msg.kind)
  if (!ids.length) return 0
  const subs = await restJson(`push_subscriptions?select=id,member_id,endpoint,p256dh,auth&member_id=in.(${ids.join(',')})`, code)
  const payload = JSON.stringify({
    title: String(msg.title || 'SportSörKör').slice(0, 80),
    body: String(msg.body || '').slice(0, 200),
    url: typeof msg.url === 'string' && msg.url.startsWith('/') ? msg.url : '/',
    tag: typeof msg.tag === 'string' ? msg.tag.slice(0, 60) : undefined,
  })
  webpush.setVapidDetails(env.subject, env.pub, env.priv)
  let sent = 0
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 })
      sent++
    } catch (e) {
      // lejárt / visszavont feliratkozás: töröljük
      if (e && (e.statusCode === 404 || e.statusCode === 410)) await rest(`push_subscriptions?id=eq.${s.id}`, code, { method: 'DELETE' })
    }
  }))
  return sent
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}')
  const chunks = []
  for await (const c of req) chunks.push(c)
  return JSON.parse(Buffer.concat(chunks).toString() || '{}')
}
