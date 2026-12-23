// Vercel függvény: edzésnapi emlékeztetők. A Supabase pg_cron hívja 10 percenként (007 SQL).
// - reggel 7-kor: „Ma edzésnap” (heti terv napja és/vagy elfogadott közös edzés)
// - kezdés előtt kb. 1 órával: „1 óra múlva edzés” (ha van időpont)
// Minden emlékeztető egyszer megy ki (reminder_log).
// Ugyanez a futás intézi a csapat-eseményeket is (_events.js): edzés vége + rekordok,
// sörszámláló, esti figyelmeztetés, heti összefoglaló.
import { checkCode, dbConfigured, rest, restJson, sendPushDetailed } from './_lib.js'
import { claim, hhmm, local, runEvents } from './_events.js'

const MORNING = 7 * 60
const MORNING_UNTIL = 11 * 60 // ha később indul a rendszer, ne küldjön „reggeli” üzenetet délután
const BEFORE = 60
const WINDOW = 30 // a 10 perces időzítés csúszására

/** Futótervek neve és hossza hetekben (a src/lib/runPlans.ts-ből; új tervnél ide is fel kell venni). */
const RUN_PLANS = {
  'c25k': ['Kanapéról 5 km-re', 8],
  'comeback': ['Visszatérés kihagyás után', 4],
  'base-z2': ['Alapállóképesség (2-es zóna)', 6],
  '5k-faster': ['5 km gyorsabban', 6],
  '10k': ['10 km-es terv', 8],
  'fartlek': ['Fartlek – játékos tempóváltás', 6],
  'hills': ['Dombfutás – láberő', 4],
  'long-build': ['Hosszú táv növelése', 10],
  'half': ['Félmaraton', 12],
  '10k-faster': ['10 km gyorsabban', 8],
  'marathon': ['Maraton', 16],
}

/** Mai futás a futótervből, vagy null (nem futónap, még nem indult, vagy már véget ért). */
export function runPlanToday(rp, today) {
  if (!rp?.start || !rp.weekdays?.includes(today.wd)) return null
  const days = Math.round((Date.parse(`${today.date}T00:00:00Z`) - Date.parse(`${rp.start}T00:00:00Z`)) / 864e5)
  const [name, weeks] = RUN_PLANS[rp.id] ?? ['futóterv', 16]
  return days >= 0 && days < weeks * 7 ? `🏃 Futás: ${name}` : null
}

export async function buildEvents(code, now = new Date()) {
  const today = local(now)
  const since = new Date(now.getTime() - 36 * 3600e3).toISOString()
  const until = new Date(now.getTime() + 36 * 3600e3).toISOString()
  const [members, plans, templates, invites, sessions, runPlans] = await Promise.all([
    restJson('members?select=id,name', code),
    restJson(`plans?select=member_id,plan_days(id,template_id,weekday,start_time)&active=eq.true`, code),
    restJson('templates?select=id,name', code),
    restJson(`invites?select=id,from_member,to_member,template_id,title,starts_at&status=eq.accepted&starts_at=gte.${since}&starts_at=lte.${until}`, code),
    restJson(`sessions?select=member_id,template_id,started_at&started_at=gte.${since}`, code),
    // külön kérés: a 013-as SQL nélkül nincs ilyen oszlop, attól a többi emlékeztető még menjen ki
    restJson('members?select=id,run_plan&run_plan=not.is.null', code).catch(() => []),
  ])
  const name = (id) => members.find((m) => m.id === id)?.name ?? '?'
  const tplName = (id) => templates.find((t) => t.id === id)?.name ?? 'Edzés'
  /** member_id -> [{ key, title, min|null, people[] }] */
  const events = new Map(members.map((m) => [m.id, []]))

  // elfogadott közös edzések ma (szervező + elfogadók)
  const groups = new Map()
  for (const i of invites) {
    const l = local(new Date(i.starts_at))
    if (l.date !== today.date) continue
    const k = `${i.from_member}|${i.starts_at}|${i.title}`
    const g = groups.get(k) ?? { key: `inv|${i.from_member}|${i.starts_at}`, title: i.title, template_id: i.template_id, min: l.min, people: new Set([i.from_member]) }
    g.people.add(i.to_member)
    groups.set(k, g)
  }
  for (const g of groups.values())
    for (const m of g.people) events.get(m)?.push({ ...g, people: [...g.people] })

  const trainedToday = (id) => sessions.some((s) => s.member_id === id && local(new Date(s.started_at)).date === today.date)

  // a heti terv mai napja, ha ma még nem edzett és nincs vele egyező közös edzés
  for (const p of plans) {
    const list = events.get(p.member_id)
    if (!list) continue
    if (trainedToday(p.member_id)) continue
    for (const d of p.plan_days ?? []) {
      if (d.weekday !== today.wd) continue
      const min = d.start_time ? Number(d.start_time.slice(0, 2)) * 60 + Number(d.start_time.slice(3, 5)) : null
      if (list.some((e) => (min != null && e.min === min) || (e.template_id && e.template_id === d.template_id))) continue
      list.push({ key: `plan|${d.id}`, title: tplName(d.template_id), template_id: d.template_id, min, people: [p.member_id] })
    }
  }
  // a futóterv mai napja
  for (const m of runPlans) {
    const title = runPlanToday(m.run_plan, today)
    if (title && !trainedToday(m.id)) events.get(m.id)?.push({ key: `run|${today.date}`, title, template_id: null, min: null, people: [m.id] })
  }
  return { today, events, name }
}

/** Ha egy eszközre sem ment ki (hiba, vagy épp nincs feliratkozott eszköz), a következő futás újra megpróbálja. */
async function retryLater(code, key, r) {
  if (r.sent === 0) await rest(`reminder_log?key=eq.${encodeURIComponent(key)}`, code, { method: 'DELETE' })
}

function describe(e, me, name) {
  const others = e.people.filter((x) => x !== me).map(name)
  return `${e.title}${e.min != null ? ` ${hhmm(e.min)}` : ''}${others.length ? ` · ${others.join(', ')}` : ''}`
}

export default async function handler(req, res) {
  // push nélkül is lefut (a sörszámláló akkor is számol), csak értesítés nem megy ki
  if (!dbConfigured()) return res.status(503).json({ error: 'A Supabase nincs beállítva.' })
  const code = req.headers['x-group-code'] || ''
  if (!(await checkCode(code))) return res.status(401).json({ error: 'Hibás csoportkód' })

  try {
    // REMINDERS_FAKE_NOW: csak helyi teszthez
    const now = process.env.REMINDERS_FAKE_NOW ? new Date(process.env.REMINDERS_FAKE_NOW) : new Date()
    const today = local(now)
    const out = []
    const errors = []
    // egy hiba (egy tagnál vagy az adatok olvasásakor) ne vigye el a többiek értesítését
    const { events, name } = await buildEvents(code, now).catch((e) => { errors.push(`terv: ${e.message || e}`); return { events: new Map() } })
    for (const [member, list] of events) {
      try {
        if (!list.length) continue
        list.sort((a, b) => (a.min ?? 9999) - (b.min ?? 9999))

        if (today.min >= MORNING && today.min < MORNING_UNTIL && list.some((e) => e.min == null || e.min > today.min)
          && await claim(code, `am|${member}|${today.date}`)) {
          const r = await sendPushDetailed(code, [member], {
            kind: 'reminder',
            title: '💪 Ma edzésnap!',
            body: list.map((e) => describe(e, member, name)).join(' • '),
          })
          await retryLater(code, `am|${member}|${today.date}`, r)
          out.push({ member, kind: 'morning', sent: r.sent, failed: r.failed })
        }

        for (const e of list) {
          if (e.min == null) continue
          const left = e.min - today.min
          if (left > BEFORE || left <= BEFORE - WINDOW) continue
          const key = `pre|${member}|${e.key}|${today.date}`
          if (!(await claim(code, key))) continue
          const r = await sendPushDetailed(code, [member], {
            kind: 'reminder',
            title: left >= 55 ? '⏰ 1 óra múlva edzés' : `⏰ ${left} perc múlva edzés`,
            body: describe(e, member, name),
          })
          await retryLater(code, key, r)
          out.push({ member, kind: 'before', key: e.key, sent: r.sent, failed: r.failed })
        }
      } catch (e) {
        errors.push(`${name(member)}: ${e.message || e}`)
      }
    }
    errors.push(...await runEvents(code, now, today, out))
    // régi naplósorok takarítása (reggel egyszer)
    if (today.min >= MORNING && today.min < MORNING + 10)
      await rest(`reminder_log?sent_at=lt.${new Date(now.getTime() - 14 * 864e5).toISOString()}`, code, { method: 'DELETE' })
    // a hibák kerülnek előre: az időzítő állapota (016 SQL) a válasz elejét mutatja
    return res.status(200).json({ at: `${today.date} ${hhmm(today.min)}`, ...(errors.length ? { errors } : {}), sent: out })
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) })
  }
}
