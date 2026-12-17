// Vercel függvény: push értesítés küldése a csapattagoknak (meghívások, válaszok).
// Szükséges környezeti változók a Vercelen: VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY.
import { checkCode, configured, readBody, sendPush } from './_lib.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST kell' })
  if (!configured()) return res.status(503).json({ error: 'A push nincs beállítva (VAPID kulcsok hiányoznak).' })
  const code = req.headers['x-group-code'] || ''
  if (!(await checkCode(code))) return res.status(401).json({ error: 'Hibás csoportkód' })

  let body
  try { body = await readBody(req) } catch { return res.status(400).json({ error: 'Hibás kérés' }) }
  const to = Array.isArray(body.to) ? body.to.slice(0, 20) : []
  if (!to.length) return res.status(400).json({ error: 'Nincs címzett' })
  try {
    return res.status(200).json({ sent: await sendPush(code, to, body) })
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) })
  }
}
