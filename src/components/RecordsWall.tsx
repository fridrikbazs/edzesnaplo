import { ChevronDown, Crown, Search, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { groupOf } from '../lib/anatomy'
import { fmtDate } from '../lib/format'
import { memberRecords, METRIC_NAME, recordEvents, type ExerciseRecord } from '../lib/recordsWall'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'
import RecordChart from './RecordChart'

const DAY = 864e5

/** Rekordok fala: a csapat friss rekordjai és egy tag összes egyéni csúcsa grafikonnal. */
export default function RecordsWall({ sessions }: { sessions: SessionFull[] }) {
  const { me, members, memberById, exerciseById } = useApp()
  const [who, setWho] = useState(me!.id)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [allRecent, setAllRecent] = useState(false)
  const member = memberById(who) ?? me!

  const recent = useMemo(() => recordEvents(sessions, exerciseById, Date.now() - 30 * DAY), [sessions, exerciseById])
  const records = useMemo(() => memberRecords(sessions, who, exerciseById), [sessions, who, exerciseById])
  const shown = records.filter((r) => !q.trim() || r.exercise.name.toLowerCase().includes(q.trim().toLowerCase()) || (r.exercise.name_en ?? '').toLowerCase().includes(q.trim().toLowerCase()))
  const groups = useMemo(() => {
    const m = new Map<string, ExerciseRecord[]>()
    for (const r of shown) {
      const g = r.exercise.category === 'cardio' ? 'Kardió' : groupOf(r.exercise)
      m.set(g, [...(m.get(g) ?? []), r])
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [shown])

  const monthPrs = recent.filter((e) => e.memberId === who).length
  const crowns = records.filter((r) => r.teamBest).length

  return (
    <div className="space-y-3 p-3">
      <section className="card space-y-2 p-3">
        <div className="flex items-center gap-2">
          <Trophy size={18} className="text-accent" strokeWidth={1.75} />
          <h2 className="flex-1 font-semibold">Friss rekordok a csapatban</h2>
          <span className="text-xs text-zinc-500">30 nap</span>
        </div>
        {recent.length === 0 && <p className="text-sm text-zinc-500">Az elmúlt 30 napban nem dőlt meg rekord. Itt az ideje!</p>}
        <ul className="divide-y divide-line">
          {recent.slice(0, allRecent ? 40 : 6).map((e, i) => {
            const m = memberById(e.memberId)
            return (
              <li key={i}>
                <Link to={`/session/${e.sessionId}`} className="flex items-center gap-3 py-2 text-sm">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m?.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate"><b className="font-semibold">{m?.name}</b> · {e.exercise.name}</span>
                    <span className="block text-xs text-zinc-500">{fmtDate(e.date)}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold tabular">{e.text}</span>
                    {e.gainPct != null && <span className="block text-xs text-accent">+{e.gainPct.toLocaleString('hu-HU', { maximumFractionDigits: 1 })}%</span>}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
        {recent.length > 6 && <button className="text-xs text-zinc-400" onClick={() => setAllRecent(!allRecent)}>{allRecent ? 'Kevesebb' : `Mind (${recent.length})`}</button>}
      </section>

      <div className="flex gap-2 overflow-x-auto">
        {members.map((x) => (
          <button key={x.id} className={`${who === x.id ? 'chip-on' : 'chip'} flex items-center gap-1.5`} onClick={() => { setWho(x.id); setOpen(null) }}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.color }} />{x.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Tile label="gyakorlat csúccsal" value={String(records.length)} />
        <Tile label="rekord 30 nap alatt" value={String(monthPrs)} />
        <Tile label="csapatcsúcs" value={String(crowns)} />
      </div>

      <label className="relative block">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input className="w-full pl-9" placeholder="Gyakorlat keresése" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      {records.length === 0 && <p className="text-sm text-zinc-500">{member.id === me!.id ? 'Még nincs rögzített edzésed.' : `${member.name} még nem rögzített edzést.`}</p>}

      {groups.map(([g, list]) => (
        <section key={g} className="space-y-1.5">
          <h3 className="label px-1">{g}</h3>
          <ul className="card divide-y divide-line p-0">
            {list.map((r) => {
              const isOpen = open === r.exercise.id
              return (
                <li key={r.exercise.id}>
                  <button className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-white/5" onClick={() => setOpen(isOpen ? null : r.exercise.id)} aria-expanded={isOpen}>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate">{r.exercise.name}</span>
                        {r.teamBest && <Crown size={14} className="shrink-0 text-accent" strokeWidth={2} aria-label="Csapatcsúcs" />}
                      </span>
                      <span className="block text-xs text-zinc-500">{METRIC_NAME[r.exercise.tracking_type]} · {fmtDate(r.bestDate)}{r.prCount ? ` · ${r.prCount}× javított` : ''}</span>
                    </span>
                    <span className="shrink-0 text-right text-lg font-bold tabular">{r.bestText}</span>
                    <ChevronDown size={16} className={`shrink-0 text-zinc-500 transition ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="space-y-2 px-4 pb-4">
                      <RecordChart ex={r.exercise} points={r.points} color={member.color} />
                      <div className="space-y-1 text-sm">
                        {r.extras.map((x) => (
                          <div key={x.label} className="flex justify-between gap-2"><span className="text-zinc-500">{x.label}</span><span className="tabular">{x.value}</span></div>
                        ))}
                      </div>
                      <div className="flex gap-3 text-sm">
                        <Link to={`/session/${r.bestSessionId}`} className="text-emerald-400">A csúcs edzése →</Link>
                        <Link to={`/exercises/${r.exercise.id}`} className="text-zinc-400">Gyakorlat →</Link>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <p className="text-xs leading-relaxed text-zinc-500">
        Súlyzós gyakorlatoknál a becsült 1RM (Epley-képlet, 12 ismétlésig) a fő mérőszám, testsúlyosnál a max ismétlés, futásnál a leghosszabb táv,
        tartásnál a leghosszabb idő. Bemelegítő sorozat nem számít. Rekord akkor dől meg, ha egy korábbi eredményt felülmúlsz; az első alkalom még nem rekord.
        A korona azt jelzi, hogy a csapatban is ez a legjobb.
      </p>
    </div>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-panel-2 p-3">
      <div className="text-xl font-bold">{value}</div>
      <div className="text-xs text-zinc-400">{label}</div>
    </div>
  )
}
