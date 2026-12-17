// Vercel serverless függvény: push értesítés küldése a csapattagoknak.
// Szükséges környezeti változók a Vercelen: VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY
// (a VITE_SUPABASE_URL és VITE_SUPABASE_ANON_KEY már megvan).
import * as webpush from 'web-push'

const SUPABASE_URL = process.env.VITE_SUPABASE_URL
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY
const PUBLIC_KEY = process.env.VITE_VAPID_PUBLIC_KEY
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY
const SUBJECT = process.env.VAPID_SUBJECT
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://vercel.app')

function rest(path, code, init = {}) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'x-group-code': code,
      'content-type': 'application/json',
      ...(init.headers || {}),
    },
  })
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') return JSON.parse(req.body)
  const chunks = []
  for await (const c of req) chunks.push(c)
  return JSON.parse(Buffer.concat(chunks).toString() || '{}')
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST kell' })
  if (!SUPABASE_URL || !SUPABASE_KEY || !PUBLIC_KEY || !PRIVATE_KEY)
    return res.status(503).json({ error: 'A push nincs beállítva (VAPID kulcsok hiányoznak).' })

  const code = req.headers['x-group-code'] || ''
  const ok = await rest('rpc/check_group_code', code, { method: 'POST', body: JSON.stringify({ code }) })
  if (!ok.ok || (await ok.json()) !== true) return res.status(401).json({ error: 'Hibás csoportkód' })

  let body
  try { body = await readBody(req) } catch { return res.status(400).json({ error: 'Hibás kérés' }) }
  const to = Array.isArray(body.to) ? body.to.filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 20) : []
  if (!to.length) return res.status(400).json({ error: 'Nincs címzett' })
  const payload = JSON.stringify({
    title: String(body.title || 'SportSörKör').slice(0, 80),
    body: String(body.body || '').slice(0, 200),
    url: typeof body.url === 'string' && body.url.startsWith('/') ? body.url : '/',
  })

  const subsRes = await rest(`push_subscriptions?select=id,endpoint,p256dh,auth&member_id=in.(${to.join(',')})`, code)
  if (!subsRes.ok) return res.status(500).json({ error: 'Nem sikerült a feliratkozások lekérése' })
  const subs = await subsRes.json()

  webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY)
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
  return res.status(200).json({ sent })
}
