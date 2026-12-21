// Közös segédfüggvények a Vercel függvényekhez (az _ előtag miatt nem végpont).
import { createECDH } from 'node:crypto'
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
export const KINDS = ['invite', 'reminder', 'social', 'activity', 'beer', 'weekly', 'fun']

/** Kiszűri azokat, akik ezt a típust kikapcsolták. Ha a 009-es SQL még nincs lefuttatva, mindenki marad. */
export async function allowed(code, ids, kind) {
  if (!kind || !KINDS.includes(kind) || !ids.length) return ids
  const r = await rest(`members?select=id,notify_prefs&id=in.(${ids.join(',')})`, code)
  if (!r.ok) return ids
  const off = new Set((await r.json()).filter((m) => m.notify_prefs && m.notify_prefs[kind] === false).map((m) => m.id))
  return ids.filter((id) => !off.has(id))
}

/** A VAPID kulcspár ellenőrzése: a privát kulcsból számolt nyilvános kulcs egyezik-e a beállítottal. */
export function vapidPairOk() {
  if (!env.pub || !env.priv) return false
  try {
    const ecdh = createECDH('prime256v1')
    ecdh.setPrivateKey(Buffer.from(env.priv, 'base64url'))
    return ecdh.getPublicKey().toString('base64url') === env.pub.replace(/=+$/, '')
  } catch {
    return false
  }
}

/** A push szolgáltatók hibáinak magyar magyarázata. */
export function explain(status, body = '') {
  const b = String(body)
  if (status === 404 || status === 410) return 'A feliratkozás lejárt vagy visszavonták (törölve, kapcsold be újra).'
  if (/BadJwtToken|BadAuthorization|ExpiredJwtToken/i.test(b)) return 'Az Apple nem fogadta el az azonosítást (VAPID_SUBJECT legyen mailto:cím vagy https://oldal, a kulcspár egyezzen).'
  if (status === 403 || /do not correspond|VapidPkHashMismatch|credentials/i.test(b)) return 'A szerver kulcsa nem egyezik azzal, amivel ez az eszköz feliratkozott (kulcscsere után újra kell feliratkozni).'
  if (status === 401) return 'A push szolgáltató elutasította az azonosítást (hibás VAPID kulcs?).'
  if (status === 413) return 'Túl nagy üzenet.'
  if (status === 429) return 'Túl sok üzenet, később újra próbálja.'
  if (status >= 500) return 'A push szolgáltató átmenetileg nem elérhető.'
  return `Ismeretlen hiba (${status || 'nincs válasz'})`
}

/** Eszköz neve a végpont alapján (melyik push szolgáltató). */
export function service(endpoint) {
  if (/push\.apple\.com/.test(endpoint)) return 'iPhone / Safari'
  if (/googleapis\.com|fcm/.test(endpoint)) return 'Android / Chrome'
  if (/mozilla/.test(endpoint)) return 'Firefox'
  if (/windows|notify\.windows/.test(endpoint)) return 'Edge / Windows'
  return 'Egyéb böngésző'
}

/**
 * Push küldése a megadott tagok összes feliratkozására, eszközönkénti eredménnyel.
 * msg: { title, body, url?, kind?, tag?, urgency? } – a kind szerint figyelembe veszi a tagok beállításait.
 * Visszaad: { sent, failed, results: [{ id, member_id, service, ok, status?, error? }] }
 */
export async function sendPushDetailed(code, memberIds, msg) {
  const valid = [...new Set(memberIds.filter((x) => /^[0-9a-f-]{36}$/i.test(x)))]
  const out = { sent: 0, failed: 0, results: [] }
  if (!configured()) return out // VAPID kulcsok nélkül csendben kihagyjuk
  const ids = msg.force ? valid : await allowed(code, valid, msg.kind)
  if (!ids.length) return out
  const subs = await restJson(`push_subscriptions?select=id,member_id,endpoint,p256dh,auth&member_id=in.(${ids.join(',')})`, code)
  const payload = JSON.stringify({
    title: String(msg.title || 'SportSörKör').slice(0, 80),
    body: String(msg.body || '').slice(0, 200),
    url: typeof msg.url === 'string' && msg.url.startsWith('/') ? msg.url : '/',
    tag: typeof msg.tag === 'string' ? msg.tag.slice(0, 60) : undefined,
    // a service worker ez alapján választ rezgést, gombokat
    kind: KINDS.includes(msg.kind) ? msg.kind : undefined,
  })
  webpush.setVapidDetails(env.subject, env.pub, env.priv)
  // emlékeztető és meghívás: „high”, hogy az Android akkukímélője ne tartsa vissza
  const urgency = msg.urgency || (['reminder', 'invite'].includes(msg.kind) ? 'high' : 'normal')
  const TTL = msg.kind === 'reminder' ? 4 * 3600 : 12 * 3600
  await Promise.all(subs.map(async (s) => {
    const r = { id: s.id, member_id: s.member_id, endpoint: s.endpoint, service: service(s.endpoint), ok: false }
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL, urgency })
      r.ok = true
      out.sent++
      await mark(code, s.id, { last_ok_at: new Date().toISOString(), last_error: null })
    } catch (e) {
      r.status = e?.statusCode ?? 0
      r.error = explain(r.status, e?.body || e?.message)
      out.failed++
      console.warn('push hiba', r.service, r.status, e?.body || e?.message)
      // lejárt / visszavont feliratkozás: töröljük
      if (r.status === 404 || r.status === 410) await rest(`push_subscriptions?id=eq.${s.id}`, code, { method: 'DELETE' })
      else await mark(code, s.id, { last_error: `${r.status} ${r.error}`.slice(0, 300), last_error_at: new Date().toISOString() })
    }
    out.results.push(r)
  }))
  return out
}

/** Eszköz állapotának mentése (a 011-es SQL oszlopai; ha még nincsenek, csendben kihagyja). */
async function mark(code, id, patch) {
  try { await rest(`push_subscriptions?id=eq.${id}`, code, { method: 'PATCH', body: JSON.stringify(patch) }) } catch { /* nem kritikus */ }
}

/** Push küldése; az elküldöttek számát adja vissza. */
export async function sendPush(code, memberIds, msg) {
  return (await sendPushDetailed(code, memberIds, msg)).sent
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}')
  const chunks = []
  for await (const c of req) chunks.push(c)
  return JSON.parse(Buffer.concat(chunks).toString() || '{}')
}
