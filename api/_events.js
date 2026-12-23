// Időzített csapat-események (a /api/reminders hívja 10 percenként, az _ előtag miatt nem végpont):
// - csapattárs befejezett edzése, benne az új rekordokkal
// - sörszámláló: a lezárt hét kiértékelése hétfő reggel (aki kevesebbet edzett, mint a terve, kört fizet)
// - esti figyelmeztetés, ha a mai tervezett edzés elmaradt és a heti terv csúszik
// - heti összefoglaló hétfő reggel
// A szabályok megegyeznek a kliens src/lib/beer.ts fájljával.
import { rest, restJson, sendPush } from './_lib.js'

export const TZ = 'Europe/Budapest'

/** Budapesti dátum (YYYY-MM-DD), a hét napja (1 = hétfő) és a nap perce. */
export function local(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
  }).formatToParts(d).map((x) => [x.type, x.value]))
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) + 1
  return { date: `${p.year}-${p.month}-${p.day}`, wd, min: Number(p.hour) * 60 + Number(p.minute) }
}
export const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

/** YYYY-MM-DD napokkal eltolva. */
export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const localDate = (iso) => local(new Date(iso)).date

/** Egyszer: ha a kulcs már szerepel a naplóban, false. */
export async function claim(code, key) {
  const r = await rest('reminder_log?on_conflict=key', code, {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify({ key }),
  })
  if (!r.ok) throw new Error(`reminder_log: ${r.status} ${await r.text()}`)
  return (await r.json()).length > 0
}
async function seen(code, key) {
  return (await restJson(`reminder_log?select=key&key=eq.${encodeURIComponent(key)}`, code)).length > 0
}

// ---------------------------------------------------------------
// Heti terv szabály (ugyanaz, mint a kliensen)
// ---------------------------------------------------------------

/**
 * Hány edzést ír elő a terv az adott héten (a hét hétfője: ws), a hét untilWd. napjáig bezárólag.
 * Csak a terv létrehozása utáni napok számítanak.
 */
export function plannedCount(plan, ws, untilWd = 7) {
  if (!plan) return 0
  const created = localDate(plan.created_at)
  return (plan.plan_days ?? []).filter((d) => d.weekday != null && d.weekday <= untilWd && addDays(ws, d.weekday - 1) >= created).length
}
/** A tag befejezett edzései az adott héten. */
export const doneCount = (sessions, memberId, ws) =>
  sessions.filter((s) => s.member_id === memberId && s.finished_at && localDate(s.started_at) >= ws && localDate(s.started_at) < addDays(ws, 7)).length

// ---------------------------------------------------------------
// Rekordok
// ---------------------------------------------------------------

function e1rm(w, r) {
  w = Number(w); r = Number(r)
  if (!w || !r || r < 1 || r > 10) return null
  return r === 1 ? w : w * (1 + r / 30)
}
const work = (sets) => (sets ?? []).filter((x) => x.done && !x.is_warmup)
const num = (v, d = 1) => Number(v).toLocaleString('hu-HU', { maximumFractionDigits: d })
const dur = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Egy gyakorlat legjobb értéke egy sorozatlistából (nagyobb a jobb), és a hozzá tartozó szöveg. */
function bestOf(ex, sets) {
  let best = null
  for (const x of work(sets)) {
    let v = null, text = ''
    if (ex.tracking_type === 'weight_reps') { v = e1rm(x.weight_kg, x.reps) ?? (x.reps > 10 ? Number(x.weight_kg) : null); text = `${num(x.weight_kg, 2)} kg × ${x.reps}` }
    else if (ex.tracking_type === 'reps') { v = Number(x.reps) || null; text = `${x.reps} ism.` }
    else if (ex.tracking_type === 'distance_time') { v = Number(x.distance_m) || null; text = `${num(Number(x.distance_m) / 1000, 2)} km` }
    else if (ex.tracking_type === 'time') { v = Number(x.duration_s) || null; text = dur(Number(x.duration_s)) }
    if (v != null && (!best || v > best.v)) best = { v, text }
  }
  return best
}

/** Az edzés új rekordjai: csak ott, ahol volt korábbi eredmény. */
async function recordsOf(code, s) {
  const exIds = [...new Set(s.session_exercises.map((se) => se.exercise_id))]
  if (!exIds.length) return []
  const [exercises, earlier] = await Promise.all([
    restJson(`exercises?select=id,name,tracking_type&id=in.(${exIds.join(',')})`, code),
    restJson(`session_exercises?select=exercise_id,sets(reps,weight_kg,distance_m,duration_s,is_warmup,done),sessions!inner(member_id,started_at,finished_at)`
      + `&sessions.member_id=eq.${s.member_id}&sessions.started_at=lt.${encodeURIComponent(s.started_at)}&sessions.finished_at=not.is.null&exercise_id=in.(${exIds.join(',')})`, code),
  ])
  const out = []
  for (const ex of exercises) {
    const now = bestOf(ex, s.session_exercises.filter((se) => se.exercise_id === ex.id).flatMap((se) => se.sets))
    const before = bestOf(ex, earlier.filter((se) => se.exercise_id === ex.id).flatMap((se) => se.sets))
    if (now && before && now.v > before.v * 1.0001) out.push(`${ex.name} ${now.text}`)
  }
  return out
}

/** Csapattársak befejezett edzései (az utóbbi 6 órából, mindegyik egyszer). */
async function finishedSessions(code, now, members, out) {
  const since = new Date(now.getTime() - 6 * 3600e3).toISOString()
  const list = await restJson(`sessions?select=id,member_id,name,started_at,finished_at,session_exercises(exercise_id,sets(reps,weight_kg,distance_m,duration_s,is_warmup,done))`
    + `&finished_at=gte.${encodeURIComponent(since)}&order=finished_at`, code)
  for (const s of list) {
    if (!(await claim(code, `fin|${s.id}`))) continue
    const who = members.find((m) => m.id === s.member_id)
    if (!who) continue
    const sets = s.session_exercises.reduce((a, se) => a + work(se.sets).length, 0)
    if (!sets) continue
    const vol = s.session_exercises.reduce((a, se) => a + work(se.sets).reduce((b, x) => b + (Number(x.reps) || 0) * (Number(x.weight_kg) || 0), 0), 0)
    const km = s.session_exercises.reduce((a, se) => a + work(se.sets).reduce((b, x) => b + (Number(x.distance_m) || 0), 0), 0) / 1000
    const min = Math.max(1, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000))
    const recs = await recordsOf(code, s).catch(() => [])
    const parts = [`${min} perc`, `${sets} sorozat`]
    if (vol >= 100) parts.push(`${num(vol / 1000, 1)} t`)
    if (km > 0) parts.push(`${num(km, 2)} km`)
    const body = parts.join(' · ') + (recs.length ? `\nÚj rekord: ${recs.slice(0, 3).join(', ')}${recs.length > 3 ? ` +${recs.length - 3}` : ''}` : '')
    const others = members.filter((m) => m.id !== s.member_id).map((m) => m.id)
    const sent = await sendPush(code, others, {
      kind: 'activity',
      title: recs.length ? `🏆 ${who.name} rekordot döntött!` : `🔥 ${who.name} edzett: ${s.name}`,
      body: recs.length ? `${s.name} · ${body}` : body,
      url: `/#/session/${s.id}`,
      tag: `fin-${s.id}`,
    })
    out.push({ kind: 'finished', session: s.id, records: recs.length, sent })
  }
}

// ---------------------------------------------------------------
// Sörszámláló, esti figyelmeztetés, heti összefoglaló
// ---------------------------------------------------------------

async function loadWeek(code, ws, today) {
  const from = new Date(Date.parse(`${ws}T00:00:00Z`) - 864e5).toISOString()
  const to = new Date(Date.parse(`${addDays(today, 1)}T00:00:00Z`) + 864e5).toISOString()
  const [plans, sessions] = await Promise.all([
    restJson('plans?select=member_id,created_at,plan_days(weekday)&active=eq.true', code),
    restJson(`sessions?select=id,member_id,started_at,finished_at,session_exercises(sets(reps,weight_kg,is_warmup,done))&started_at=gte.${from}&started_at=lt.${to}`, code),
  ])
  const planOf = (id) => plans.find((p) => p.member_id === id) ?? null
  return { planOf, sessions }
}

/** A lezárt hét kiértékelése: tartozás beírása és értesítés. Hétfőn 6:00 után, egyszer. */
async function closeWeek(code, today, members, out) {
  const ws = addDays(today.date, -7 - (today.wd - 1))
  const key = `beerweek|${ws}`
  if (await seen(code, key)) return null
  const { planOf, sessions } = await loadWeek(code, ws, addDays(ws, 6))
  const rows = []
  const summary = []
  for (const m of members) {
    const planned = plannedCount(planOf(m.id), ws)
    const done = doneCount(sessions, m.id, ws)
    summary.push({ m, planned, done, sessions: sessions.filter((s) => s.member_id === m.id && s.finished_at && localDate(s.started_at) >= ws && localDate(s.started_at) < addDays(ws, 7)) })
    if (planned > 0 && done < planned)
      rows.push({ member_id: m.id, week_start: ws, planned, done, rounds: Math.min(7, planned - done), reason: `${done}/${planned} edzés a héten` })
  }
  let created = []
  if (rows.length) {
    const r = await rest('beer_debts?on_conflict=member_id,week_start', code, {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify(rows),
    })
    if (!r.ok) throw new Error(`beer_debts: ${r.status} ${await r.text()}`)
    created = await r.json()
  }
  await claim(code, key)
  if (created.length) {
    const name = (id) => members.find((m) => m.id === id)?.name ?? '?'
    const text = created.map((d) => `${name(d.member_id)} ${d.rounds} kör (${d.done}/${d.planned})`).join(', ')
    const sent = await sendPush(code, members.map((m) => m.id), {
      kind: 'beer', title: '🍺 Sörszámláló', body: `Múlt heti terv nem jött össze: ${text}. Egészségetekre!`, url: '/#/beer', tag: `beer-${ws}`,
    })
    out.push({ kind: 'beer', week: ws, created: created.length, sent })
  }
  return { ws, summary }
}

/** Heti összefoglaló hétfőn 8 és 11 között, egyszer. */
async function weeklySummary(code, today, members, closed, out) {
  const ws = addDays(today.date, -7 - (today.wd - 1))
  if (!(await claim(code, `weekly|${ws}`))) return
  let summary = closed?.summary
  if (!summary) {
    const { planOf, sessions } = await loadWeek(code, ws, addDays(ws, 6))
    summary = members.map((m) => ({
      m, planned: plannedCount(planOf(m.id), ws), done: doneCount(sessions, m.id, ws),
      sessions: sessions.filter((s) => s.member_id === m.id && s.finished_at && localDate(s.started_at) >= ws && localDate(s.started_at) < addDays(ws, 7)),
    }))
  }
  let open = []
  try { open = await restJson('beer_debts?select=member_id,rounds&status=eq.open', code) } catch { /* 009 SQL nélkül nincs sörszámláló */ }
  const owed = new Map()
  for (const d of open) owed.set(d.member_id, (owed.get(d.member_id) ?? 0) + d.rounds)
  const vol = (list) => list.reduce((a, s) => a + s.session_exercises.reduce((b, se) => b + work(se.sets).reduce((c, x) => c + (Number(x.reps) || 0) * (Number(x.weight_kg) || 0), 0), 0), 0)
  const team = summary.map((x) => `${x.m.name} ${x.done}${x.planned ? `/${x.planned}` : ''}`).join(' · ')
  const beer = [...owed.entries()].map(([id, n]) => `${members.find((m) => m.id === id)?.name ?? '?'} ${n}`).join(', ')
  let sent = 0
  for (const x of summary) {
    const v = vol(x.sessions)
    const mine = `Te: ${x.done}${x.planned ? `/${x.planned}` : ''} edzés${v >= 100 ? `, ${num(v / 1000, 1)} t` : ''}.`
    sent += await sendPush(code, [x.m.id], {
      kind: 'weekly', title: '📊 Heti összefoglaló', body: `${mine} Csapat: ${team}.${beer ? ` Sörtartozás: ${beer}.` : ''}`, url: '/#/stats', tag: `weekly-${ws}`,
    })
  }
  out.push({ kind: 'weekly', week: ws, sent })
}

/** Este 19 és 21 között: ha ma tervezett edzésnap volt, nem edzett, és csúszik a heti terv. */
async function eveningNudge(code, today, members, out) {
  const ws = addDays(today.date, -(today.wd - 1))
  const { planOf, sessions } = await loadWeek(code, ws, today.date)
  for (const m of members) {
    const plan = planOf(m.id)
    if (!plan || !(plan.plan_days ?? []).some((d) => d.weekday === today.wd)) continue
    if (sessions.some((s) => s.member_id === m.id && localDate(s.started_at) === today.date)) continue
    const total = plannedCount(plan, ws)
    const due = plannedCount(plan, ws, today.wd)
    const done = doneCount(sessions, m.id, ws)
    if (done >= due) continue
    if (!(await claim(code, `eve|${m.id}|${today.date}`))) continue
    const missing = total - done
    const last = today.wd === 7
    const sent = await sendPush(code, [m.id], {
      kind: 'reminder',
      title: last ? '⏳ Ma zárul a hét' : '😬 Elmaradt a mai edzés?',
      body: last
        ? `Még ${missing} edzés hiányzik a heti tervből. Ha ma nem jön össze, ${missing} kör a tiéd a sörszámlálón.`
        : `A héten ${done}/${total} edzés van meg. Még pótolhatod, különben a hét végén kör jár érte.`,
      url: '/', tag: `eve-${today.date}`,
    })
    out.push({ kind: 'evening', member: m.id, sent })
  }
}

// ---------------------------------------------------------------
// Ugratások és motiváció (kind: 'fun', a Profilban kikapcsolható). Ritkán, hogy ne legyen idegesítő.
// ---------------------------------------------------------------

/** Determinisztikus „véletlen” 0–99 (ugyanarra a kulcsra mindig ugyanaz, így a 10 perces futások nem sorsolnak újra). */
function dice(key) {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0) % 100
}
const pick = (list, key) => list[dice(key) % list.length]

/** A hét eddigi állása tagonként. */
function standings(members, planOf, sessions, ws) {
  return members.map((m) => {
    const planned = plannedCount(planOf(m.id), ws)
    const done = doneCount(sessions, m.id, ws)
    return { m, planned, done, score: planned ? done / planned : done / 3 }
  })
}

/** Reggel 8 és 10 között, kedden, csütörtökön és szombaton, kb. minden második alkalommal: kis noszogatás annak, aki nem edzésnapos és 2 napja nem edzett. */
async function morningNudge(code, today, members, week, out) {
  const { planOf, sessions, ws } = week
  const st = standings(members, planOf, sessions, ws)
  const leader = [...st].sort((a, b) => b.done - a.done)[0]
  for (const m of members) {
    if (dice(`nudge|${m.id}|${today.date}`) >= 50) continue
    const plan = planOf(m.id)
    if ((plan?.plan_days ?? []).some((d) => d.weekday === today.wd)) continue // annak ott a „Ma edzésnap!”
    const recent = sessions.some((s) => s.member_id === m.id && localDate(s.started_at) >= addDays(today.date, -2))
    if (recent) continue
    if (await seen(code, `am|${m.id}|${today.date}`)) continue // közös edzésről vagy futásról ma már kapott emlékeztetőt
    if (!(await claim(code, `fun|nudge|${m.id}|${today.date}`))) continue
    const lines = [
      ['Ma egy kondi? 👀', 'Csak szólok: a súlyok nem emelik fel magukat.'],
      ['🏃 Futás ma este?', 'Pár kilométer, és már jár is a sör.'],
      ['💪 Napi noszogatás', 'A holnapi éned hálás lesz a mai edzésért.'],
      ['🍺 A sörszámláló figyel', 'Minden kihagyott terv egy kör. Csak mondom.'],
      ['🔥 Ma te jössz?', 'Fél óra is számít. Indíts egy edzést, a többit az app intézi.'],
    ]
    if (leader && leader.m.id !== m.id && leader.done > 0) lines.push(['👀 Ráérsz ma?', `${leader.m.name} már ${leader.done} edzésnél jár a héten.`])
    const [title, body] = pick(lines, `${m.id}|${today.date}`)
    const sent = await sendPush(code, [m.id], { kind: 'fun', title, body, url: '/', tag: `nudge-${today.date}` })
    out.push({ kind: 'nudge', member: m.id, sent })
  }
}

/** Csütörtök délben: ki áll a legjobban és ki a legrosszabbul a héten (csak ha legalább 3-an edzenek / terveznek). */
async function weekStanding(code, today, members, week, out) {
  const { planOf, sessions, ws } = week
  const st = standings(members, planOf, sessions, ws).filter((x) => x.planned > 0 || x.done > 0)
  if (st.length < 3) return
  if (!(await claim(code, `fun|stand|${ws}`))) return
  const sorted = [...st].sort((a, b) => b.score - a.score || b.done - a.done)
  const top = sorted[0]
  const bottom = sorted[sorted.length - 1]
  const list = sorted.map((x) => `${x.m.name} ${x.done}${x.planned ? `/${x.planned}` : ''}`).join(' · ')
  let sent = 0
  // holtverseny az élen: nincs király
  if (top.done > 0 && sorted[1].score < top.score)
    sent += await sendPush(code, [top.m.id], { kind: 'fun', title: '👑 Te vezetsz a héten!', body: `${list}. Tartsd meg a trónt!`, url: '/#/stats', tag: `stand-${ws}` })
  // a sereghajtó csak akkor kap, ha egyedül van hátul és tényleg le van maradva
  if (bottom.score < sorted[sorted.length - 2].score && (bottom.planned ? bottom.done < bottom.planned : true))
    sent += await sendPush(code, [bottom.m.id], {
      kind: 'fun', title: '🐢 Te állsz a legrosszabbul a héten',
      body: `${list}. Van még pár nap, hogy ne te fizesd a kört 🍺`, url: '/', tag: `stand-${ws}`,
    })
  out.push({ kind: 'standing', week: ws, sent })
}

/** Ha valaki a heti terv összes edzését megcsinálta: gratuláció (hetente egyszer). */
async function allDone(code, members, week, out) {
  const { planOf, sessions, ws } = week
  for (const x of standings(members, planOf, sessions, ws)) {
    if (!x.planned || x.done < x.planned) continue
    if (!(await claim(code, `fun|alldone|${x.m.id}|${ws}`))) continue
    const [title, body] = pick([
      ['✅ Minden heti edzés megvan!', `${x.done}/${x.planned}. Ez megér egy sört 🍺`],
      ['🏁 Heti terv teljesítve!', `${x.done}/${x.planned} edzés. Ma te nem fizetsz kört, de egy sör azért jár 🍺`],
      ['🎉 Kipipálva a hét!', `Mind a ${x.planned} tervezett edzés megvan. Egészségedre! 🍻`],
    ], `${x.m.id}|${ws}`)
    const sent = await sendPush(code, [x.m.id], { kind: 'fun', title, body, url: '/#/stats', tag: `alldone-${ws}` })
    out.push({ kind: 'alldone', member: x.m.id, sent })
  }
}

/** Péntek délután: ha van nyitott sörtartozás, „SörKör mikor?” mindenkinek. */
async function sorKor(code, today, members, out) {
  let open = []
  try { open = await restJson('beer_debts?select=member_id,rounds&status=eq.open', code) } catch { return }
  if (!open.length) return
  if (!(await claim(code, `fun|sorkor|${today.date}`))) return
  const owed = new Map()
  for (const d of open) owed.set(d.member_id, (owed.get(d.member_id) ?? 0) + d.rounds)
  const text = [...owed.entries()].map(([id, n]) => `${members.find((m) => m.id === id)?.name ?? '?'} ${n} kör`).join(', ')
  const body = pick([
    `Nyitott tartozás: ${text}. Péntek van, csak mondom…`,
    `${text}. A hétvége pont jó lenne rá 🍻`,
    `A sörszámláló szerint: ${text}. Ki szervezi?`,
  ], today.date)
  const sent = await sendPush(code, members.map((m) => m.id), { kind: 'fun', title: '🍻 SörKör mikor?', body, url: '/#/beer', tag: `sorkor-${today.date}` })
  out.push({ kind: 'sorkor', sent })
}

async function funEvents(code, today, members, out) {
  const inDay = today.min >= 8 * 60 && today.min < 22 * 60
  if (!inDay) return
  const ws = addDays(today.date, -(today.wd - 1))
  const w = await loadWeek(code, ws, today.date)
  const week = { ...w, ws }
  await allDone(code, members, week, out)
  if ([2, 4, 6].includes(today.wd) && today.min < 10 * 60) await morningNudge(code, today, members, week, out)
  if (today.wd === 4 && today.min >= 12 * 60 && today.min < 13 * 60) await weekStanding(code, today, members, week, out)
  if (today.wd === 5 && today.min >= 15 * 60 && today.min < 16 * 60) await sorKor(code, today, members, out)
}

/** Az összes időzített csapat-esemény; mindegyik hibája külön, hogy egy hiba ne állítsa meg a többit. */
export async function runEvents(code, now, today, out) {
  const members = await restJson('members?select=id,name', code)
  const errors = []
  const step = async (name, fn) => { try { return await fn() } catch (e) { errors.push(`${name}: ${e.message || e}`); return null } }

  await step('finished', () => finishedSessions(code, now, members, out))
  let closed = null
  if (today.wd === 1 && today.min >= 6 * 60) closed = await step('beer', () => closeWeek(code, today, members, out))
  if (today.wd === 1 && today.min >= 8 * 60 && today.min < 11 * 60) await step('weekly', () => weeklySummary(code, today, members, closed, out))
  if (today.min >= 19 * 60 && today.min < 21 * 60) await step('evening', () => eveningNudge(code, today, members, out))
  await step('fun', () => funEvents(code, today, members, out))
  return errors
}
