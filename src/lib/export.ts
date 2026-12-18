/**
 * Adatmentés: az edzések letöltése CSV-ben (Excel / Google Táblázatok) és teljes JSON-mentés.
 * A CSV pontosvesszővel tagolt, tizedesvesszős és UTF-8 BOM-mal kezdődik, így a magyar
 * Excel is helyesen nyitja meg.
 */
import { db, must } from './supabase'
import type { Exercise, Member, SessionFull } from './types'

const PAGE = 500

/** Az összes befejezett edzés lapozva (a Supabase egyszerre legfeljebb 1000 sort ad). */
async function allSessions(memberId?: string): Promise<SessionFull[]> {
  const out: SessionFull[] = []
  for (let from = 0; ; from += PAGE) {
    let q = db().from('sessions').select('*, session_exercises(*, sets(*))').not('finished_at', 'is', null)
    if (memberId) q = q.eq('member_id', memberId)
    const rows = must<SessionFull[]>(await q.order('started_at').order('id').range(from, from + PAGE - 1))
    out.push(...rows)
    if (rows.length < PAGE) return out
  }
}

const cell = (v: unknown): string => {
  if (v == null) return ''
  const s = typeof v === 'number' ? v.toLocaleString('hu-HU', { useGrouping: false, maximumFractionDigits: 3 }) : String(v)
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const pad = (n: number) => String(n).padStart(2, '0')
const date = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const time = (iso: string | null) => { if (!iso) return ''; const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }
const RATING = { easy: 'könnyű', ok: 'megfelelő', hard: 'nehéz' } as const

const HEAD = ['Dátum', 'Kezdés', 'Befejezés', 'Tag', 'Edzés', 'Gyakorlat', 'Gyakorlat (angol)', 'Izomcsoport', 'Sorozat', 'Bemelegítő',
  'Ismétlés', 'Súly (kg)', 'Táv (km)', 'Idő (mm:ss)', 'Idő (mp)', 'Értékelés', 'Gyakorlat megjegyzés', 'Edzés megjegyzés']

const mmss = (s: number | null) => (s == null ? '' : `${Math.floor(s / 60)}:${pad(s % 60)}`)

export function toCsv(sessions: SessionFull[], memberById: (id: string) => Member | undefined, exById: (id: string) => Exercise | undefined): string {
  const lines = [HEAD.join(';')]
  const sorted = [...sessions].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at))
  for (const s of sorted) {
    const ses = [...s.session_exercises].sort((a, b) => a.position - b.position)
    for (const se of ses) {
      const ex = exById(se.exercise_id)
      for (const x of [...se.sets].sort((a, b) => a.set_number - b.set_number)) {
        if (!x.done) continue
        lines.push([
          date(s.started_at), time(s.started_at), time(s.finished_at), memberById(s.member_id)?.name ?? '', s.name,
          ex?.name ?? '', ex?.name_en ?? '', ex?.muscle ?? '', x.set_number, x.is_warmup ? 'igen' : '',
          x.reps, x.weight_kg != null ? Number(x.weight_kg) : null, x.distance_m != null ? Number(x.distance_m) / 1000 : null,
          mmss(x.duration_s), x.duration_s, se.rating ? RATING[se.rating] : '', se.notes, s.notes,
        ].map(cell).join(';'))
      }
    }
  }
  return '\ufeff' + lines.join('\r\n') + '\r\n'
}

function download(name: string, text: string, type: string) {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

const today = () => date(new Date().toISOString())
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()

/** CSV letöltése: a saját edzések (memberId) vagy az egész csapat. Visszaadja a sorok számát. */
export async function exportCsv(opts: { memberId?: string; memberName?: string }, memberById: (id: string) => Member | undefined, exById: (id: string) => Exercise | undefined): Promise<number> {
  const sessions = await allSessions(opts.memberId)
  const csv = toCsv(sessions, memberById, exById)
  download(`sportsorkor-${opts.memberName ? slug(opts.memberName) : 'csapat'}-${today()}.csv`, csv, 'text/csv;charset=utf-8')
  return csv.split('\r\n').length - 2
}

/** Teljes mentés JSON-ben: minden tábla, amit az app használ (visszatöltéshez / archiváláshoz). */
export async function exportJson(): Promise<void> {
  const tables = ['members', 'exercises', 'templates', 'template_exercises', 'plans', 'plan_days', 'sessions', 'session_exercises', 'sets',
    'session_likes', 'session_comments', 'invites', 'beer_debts']
  const out: Record<string, unknown[]> = {}
  for (const t of tables) {
    const rows: unknown[] = []
    for (let from = 0; ; from += 1000) {
      const r = await db().from(t).select('*').order(t === 'session_likes' ? 'created_at' : 'id').range(from, from + 999)
      if (r.error) break // pl. a tábla még nincs létrehozva (régebbi SQL)
      rows.push(...r.data)
      if (r.data.length < 1000) break
    }
    out[t] = rows
  }
  download(`sportsorkor-mentes-${today()}.json`, JSON.stringify({ app: 'SportSörKör', exported_at: new Date().toISOString(), tables: out }, null, 1), 'application/json')
}
