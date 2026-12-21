/**
 * Testnapló (testsúly, körméretek), fájdalom / sérülés jelölése és az RPE beállítás a Profilban.
 */
import { Bandage, Gauge, Plus, Ruler, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fmtDate, parseNum } from '../lib/format'
import { AREAS, areaLabel, injuriesOf, type Injury, type InjuryLevel } from '../lib/injuries'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'
import type { BodyLog } from '../lib/types'
import { confirmDialog, toast, useBackToClose } from './Dialogs'

const NEEDS_SQL = 'Ehhez futtasd le a 015_body_rpe_injury.sql-t a Supabase-ben.'
const sqlMissing = (m: string) => /body_logs|injuries|rpe|schema cache|does not exist|column/i.test(m)

export async function fetchBodyLogs(memberIds?: string[]): Promise<BodyLog[]> {
  let q = db().from('body_logs').select('*').order('logged_on', { ascending: true }).limit(1000)
  if (memberIds?.length) q = q.in('member_id', memberIds)
  const { data, error } = await q
  if (error) { if (sqlMissing(error.message)) return []; throw new Error(error.message) }
  return (data ?? []) as BodyLog[]
}

const FIELDS: { k: keyof BodyLog; label: string; unit: string; ph: string }[] = [
  { k: 'weight_kg', label: 'Testsúly', unit: 'kg', ph: '80' },
  { k: 'waist_cm', label: 'Derék', unit: 'cm', ph: '84' },
  { k: 'chest_cm', label: 'Mell', unit: 'cm', ph: '102' },
  { k: 'hip_cm', label: 'Csípő', unit: 'cm', ph: '98' },
  { k: 'arm_cm', label: 'Felkar', unit: 'cm', ph: '36' },
  { k: 'thigh_cm', label: 'Comb', unit: 'cm', ph: '58' },
]
const fmt = (n: number | null | undefined, d = 1) => (n == null ? '–' : Number(n).toLocaleString('hu-HU', { maximumFractionDigits: d }))
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** Egyszerű vonaldiagram (SVG) egy mérésre. */
function Spark({ points, color = '#a78bfa' }: { points: { x: number; y: number }[]; color?: string }) {
  if (points.length < 2) return null
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const W = 300, H = 70, pad = 6
  const px = (x: number) => pad + ((x - x0) / Math.max(1, x1 - x0)) * (W - 2 * pad)
  const py = (y: number) => H - pad - ((y - y0) / Math.max(0.5, y1 - y0)) * (H - 2 * pad)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-16 w-full" aria-hidden>
      <path d={`${d} L${px(x1)},${H} L${px(x0)},${H} Z`} fill={color} opacity="0.08" />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => <circle key={i} cx={px(p.x)} cy={py(p.y)} r={i === points.length - 1 ? 3.5 : 2} fill={color} />)}
    </svg>
  )
}

/** Profil: testsúly és körméretek napló, változással és grafikonnal. */
export function BodyLogCard() {
  const { me, reloadMembers } = useApp()
  const [logs, setLogs] = useState<BodyLog[] | null>(null)
  const [adding, setAdding] = useState(false)
  const [metric, setMetric] = useState<keyof BodyLog>('weight_kg')
  const load = () => fetchBodyLogs([me!.id]).then(setLogs).catch(() => setLogs([]))
  useEffect(() => { void load() }, [me]) // eslint-disable-line react-hooks/exhaustive-deps

  const series = (logs ?? []).filter((l) => l[metric] != null).map((l) => ({ x: Date.parse(l.logged_on), y: Number(l[metric]) }))
  const last = series.at(-1)
  const first = series[0]
  const f = FIELDS.find((x) => x.k === metric)!
  const has = FIELDS.filter((x) => (logs ?? []).some((l) => l[x.k] != null))
  const latest = [...(logs ?? [])].reverse()

  return (
    <section className="card space-y-3">
      <div className="flex items-center gap-2">
        <Ruler size={18} className="text-accent-2" />
        <h2 className="flex-1 font-semibold">Testsúly és körméretek</h2>
        <button className="chip flex items-center gap-1 text-xs" onClick={() => setAdding(true)}><Plus size={13} /> Mérés</button>
      </div>
      {logs && logs.length === 0 && <p className="text-sm text-zinc-500">Írd fel hetente egyszer (pl. hétfő reggel, éhgyomorra) a testsúlyod és ha akarod, a körméreteidet. Így látszik, merre változol, és a relatív erőd (kg / testsúly) is pontos lesz.</p>}
      {has.length > 0 && (
        <>
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
            {has.map((x) => <button key={x.k} className={`${metric === x.k ? 'chip-2-on' : 'chip'} shrink-0 text-xs`} onClick={() => setMetric(x.k)}>{x.label}</button>)}
          </div>
          {last && (
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">{fmt(last.y)} {f.unit}</span>
              {first && series.length > 1 && (
                <span className={`text-sm ${last.y - first.y === 0 ? 'text-zinc-400' : (last.y - first.y < 0) === (metric !== 'arm_cm' && metric !== 'chest_cm') ? 'text-accent' : 'text-amber-300'}`}>
                  {last.y - first.y > 0 ? '+' : ''}{fmt(last.y - first.y)} {f.unit} {fmtDate(new Date(first.x).toISOString())} óta
                </span>
              )}
            </div>
          )}
          <Spark points={series} />
          <ul className="divide-y divide-line text-sm">
            {latest.slice(0, 4).map((l) => (
              <li key={l.id} className="flex items-center gap-2 py-1.5">
                <span className="w-20 shrink-0 text-xs text-zinc-500">{fmtDate(`${l.logged_on}T12:00:00`)}</span>
                <span className="min-w-0 flex-1 truncate text-zinc-300">{FIELDS.filter((x) => l[x.k] != null).map((x) => `${x.label.toLowerCase()} ${fmt(l[x.k] as number)}`).join(' · ')}</span>
                <button className="icon-btn text-zinc-600" aria-label="Mérés törlése" onClick={async () => {
                  if (!(await confirmDialog('Törlöd ezt a mérést?', { ok: 'Törlés', danger: true }))) return
                  await db().from('body_logs').delete().eq('id', l.id)
                  void load()
                }}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        </>
      )}
      {adding && <BodyLogSheet onClose={() => setAdding(false)} onSaved={async (w) => {
        setAdding(false)
        // a legfrissebb testsúly a profilba is kerüljön (erőszint, relatív erő)
        if (w != null) { await db().from('members').update({ body_weight_kg: w }).eq('id', me!.id); void reloadMembers() }
        void load()
      }} />}
    </section>
  )
}

function BodyLogSheet({ onClose, onSaved }: { onClose: () => void; onSaved: (weight: number | null) => void }) {
  const { me } = useApp()
  useBackToClose(onClose)
  const [date, setDate] = useState(todayStr())
  const [v, setV] = useState<Record<string, string>>({ weight_kg: me!.body_weight_kg ? String(Number(me!.body_weight_kg)) : '' })
  const [busy, setBusy] = useState(false)
  async function save() {
    const row: Record<string, unknown> = { member_id: me!.id, logged_on: date }
    for (const x of FIELDS) row[x.k] = parseNum(v[x.k] ?? '')
    if (FIELDS.every((x) => row[x.k] == null)) return toast('Adj meg legalább egy értéket.', { tone: 'error' })
    setBusy(true)
    try {
      must(await db().from('body_logs').upsert(row, { onConflict: 'member_id,logged_on' }))
      toast('Mérés elmentve.', { tone: 'ok' })
      onSaved(row.weight_kg as number | null)
    } catch (e) {
      const m = (e as Error).message
      toast(sqlMissing(m) ? NEEDS_SQL : m.includes('check') ? 'Valamelyik érték nem reális, nézd át.' : m, { tone: 'error' })
      setBusy(false)
    }
  }
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div className="mx-auto max-h-[90dvh] w-full max-w-xl space-y-3 overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto h-1 w-10 rounded-full bg-zinc-700" />
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Ruler size={18} className="text-accent-2" /> Új mérés</h2>
        <label className="block space-y-1"><span className="label block">Nap</span>
          <input type="date" className="w-full" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          {FIELDS.map((x) => (
            <label key={x.k} className="space-y-1"><span className="label block">{x.label} ({x.unit})</span>
              <input className="w-full" inputMode="decimal" placeholder={x.ph} value={v[x.k] ?? ''} onChange={(e) => setV({ ...v, [x.k]: e.target.value })} />
            </label>
          ))}
        </div>
        <p className="text-xs text-zinc-500">Elég a testsúly; a körméreteket centivel, a legszélesebb (derék: a köldök) magasságban mérd.</p>
        <button className="btn w-full" disabled={busy} onClick={save}>{busy ? 'Mentés…' : 'Mentés'}</button>
      </div>
    </div>
  )
}

/** Profil: fájdalom / sérülés jelölése. A tervező kikerüli, edzés közben figyelmeztet. */
export function InjuryCard() {
  const { me, reloadMembers } = useApp()
  const list = injuriesOf(me)
  const [adding, setAdding] = useState(false)
  const [area, setArea] = useState<string | null>(null)
  const [level, setLevel] = useState<InjuryLevel>('enyhe')
  const [note, setNote] = useState('')

  async function save(next: Injury[]) {
    const { error } = await db().from('members').update({ injuries: next }).eq('id', me!.id)
    if (error) return toast(sqlMissing(error.message) ? NEEDS_SQL : error.message, { tone: 'error' })
    await reloadMembers()
  }
  async function add() {
    if (!area) return toast('Válaszd ki, hol fáj.', { tone: 'error' })
    await save([...list.filter((x) => x.area !== area), { area, level, note: note.trim() || undefined, since: todayStr() }])
    setAdding(false); setArea(null); setNote(''); setLevel('enyhe')
  }
  return (
    <section className="card space-y-3">
      <div className="flex items-center gap-2">
        <Bandage size={18} className="text-red-300" />
        <h2 className="flex-1 font-semibold">Fájdalom, sérülés</h2>
        {!adding && <button className="chip flex items-center gap-1 text-xs" onClick={() => setAdding(true)}><Plus size={13} /> Jelölés</button>}
      </div>
      {list.length === 0 && !adding && <p className="text-sm text-zinc-500">Ha valamid fáj, jelöld itt: a heti terv összeállítója kikerüli az érintett gyakorlatokat, edzés közben pedig szólunk és helyettesítést ajánlunk.</p>}
      {list.map((x) => (
        <div key={x.area} className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${x.level === 'erős' ? 'border-red-400/40 bg-red-400/5' : 'border-amber-400/40 bg-amber-400/5'}`}>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{areaLabel(x.area)} <span className={`ml-1 text-xs font-normal ${x.level === 'erős' ? 'text-red-300' : 'text-amber-300'}`}>{x.level === 'erős' ? 'erős fájdalom / sérülés' : 'enyhe fájdalom'}</span></span>
            <span className="block truncate text-xs text-zinc-500">{x.since ? `${fmtDate(`${x.since}T12:00:00`)} óta` : ''}{x.note ? ` · ${x.note}` : ''}</span>
          </span>
          <button className="chip text-xs" onClick={() => save(list.filter((y) => y.area !== x.area))}>Elmúlt</button>
        </div>
      ))}
      {adding && (
        <div className="space-y-2 rounded-2xl border border-line bg-panel-2 p-3">
          <div className="flex items-center"><span className="label flex-1">Hol fáj?</span><button className="icon-btn" onClick={() => setAdding(false)} aria-label="Mégse"><X size={16} /></button></div>
          <div className="flex flex-wrap gap-1.5">
            {AREAS.map((a) => <button key={a.id} className={`${area === a.id ? 'chip-on' : 'chip'} text-xs`} onClick={() => setArea(a.id)}>{a.label}</button>)}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button className={level === 'enyhe' ? 'chip-on py-2' : 'chip py-2'} onClick={() => setLevel('enyhe')}>Enyhe<span className="block text-[10px] opacity-70">csak figyelmeztet</span></button>
            <button className={level === 'erős' ? 'chip-on py-2' : 'chip py-2'} onClick={() => setLevel('erős')}>Erős / sérülés<span className="block text-[10px] opacity-70">teljesen kikerüli</span></button>
          </div>
          <input className="w-full" placeholder="Megjegyzés (nem kötelező), pl. fekvenyomásnál szúr" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} />
          <button className="btn w-full py-2" onClick={add}>Mentés</button>
        </div>
      )}
    </section>
  )
}

const RPE_KEY = 'edzesnaplo.rpe'
export const rpeEnabled = () => localStorage.getItem(RPE_KEY) === '1'

/** Profil: edzés közbeni extra mezők (RPE). Eszközönként tárolva. */
export function TrainingPrefsCard() {
  const [on, setOn] = useState(rpeEnabled())
  return (
    <section className="card space-y-2">
      <div className="flex items-center gap-2"><Gauge size={18} className="text-accent-2" /><h2 className="flex-1 font-semibold">Edzés közben</h2></div>
      <button className="flex w-full items-center gap-3 text-left" role="switch" aria-checked={on} onClick={() => { const n = !on; setOn(n); localStorage.setItem(RPE_KEY, n ? '1' : '0') }}>
        <span className="min-w-0 flex-1">
          <span className="block text-sm">RPE sorozatonként</span>
          <span className="block text-xs text-zinc-500">Érzett nehézség 6–10 között (10 = egy ismétlés sem ment volna több). Ha megadod, a következő edzés ajánlása ehhez igazodik.</span>
        </span>
        <span className={`relative h-6 w-10 shrink-0 rounded-full transition ${on ? 'bg-accent' : 'bg-zinc-700'}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-black transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} /></span>
      </button>
    </section>
  )
}

