// Vercel függvény: push értesítés küldése a csapattagoknak (meghívások, válaszok), és tesztüzenet diagnosztikával.
// Szükséges környezeti változók a Vercelen: VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (ajánlott: VAPID_SUBJECT=mailto:...).
import { checkCode, configured, env, readBody, sendPushDetailed, vapidPairOk } from './_lib.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST kell' })
  const code = req.headers['x-group-code'] || ''
  if (!(await checkCode(code))) return res.status(401).json({ error: 'Hibás csoportkód' })

  let body
  try { body = await readBody(req) } catch { return res.status(400).json({ error: 'Hibás kérés' }) }

  // diagnosztika: a beállítás hibái akkor is kiderüljenek, ha nem megy ki üzenet
  const diag = {
    configured: configured(),
    hasPublic: Boolean(env.pub),
    hasPrivate: Boolean(env.priv),
    pairOk: vapidPairOk(),
    clientKeyMatches: typeof body.clientKey === 'string' ? body.clientKey.trim().replace(/=+$/, '') === (env.pub || '').replace(/=+$/, '') : null,
    subject: env.subject.startsWith('mailto:') ? 'mailto:…' : env.subject,
    subjectSet: Boolean(process.env.VAPID_SUBJECT),
  }
  if (!configured()) return res.status(503).json({ error: 'A push nincs beállítva (VAPID kulcsok hiányoznak a Vercelen).', diag })

  const to = Array.isArray(body.to) ? body.to.slice(0, body.test ? 1 : 20) : []
  if (!to.length) return res.status(400).json({ error: 'Nincs címzett' })
  try {
    const msg = body.test
      ? { title: '✅ SportSörKör teszt', body: 'Ha ezt látod, az értesítések működnek ezen az eszközön. 💪', url: '/#/profile', tag: 'test', force: true, urgency: 'high' }
      : body
    const r = await sendPushDetailed(code, to, msg)
    return res.status(200).json(body.test ? { ...r, diag } : { sent: r.sent, failed: r.failed })
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e), diag })
  }
}
