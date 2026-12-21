import { CalendarPlus, ClipboardList, History as HistoryIcon, Plus } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchFinishedSessions, fetchTemplates, type TemplateFull } from '../lib/api'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'
import { startLocalSession } from '../lib/workout'
import { useBackToClose } from './Dialogs'

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/**
 * Elfelejtett / telefon nélküli edzés utólagos felvitele. Megadod a napot, a kezdést és a hosszát,
 * kiválasztod a kiindulást (üres, sablon, korábbi edzés), és a szokásos szerkesztő nyílik meg.
 */
export default function RetroSheet({ onClose }: { onClose: () => void }) {
  const { me, exerciseById } = useApp()
  const nav = useNavigate()
  useBackToClose(onClose)
  const yesterday = new Date(Date.now() - 864e5)
  const [date, setDate] = useState(ymd(yesterday))
  const [time, setTime] = useState('18:00')
  const [minutes, setMinutes] = useState('60')
  const [templates, setTemplates] = useState<TemplateFull[]>([])
  const [recent, setRecent] = useState<SessionFull[]>([])
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    fetchTemplates().then(setTemplates).catch(() => {})
    fetchFinishedSessions({ memberId: me!.id, limit: 5 }).then(setRecent).catch(() => {})
  }, [me])

  const mine = templates.filter((t) => t.member_id === me!.id && t.template_exercises.length > 0)

  function go(opts: Omit<Parameters<typeof startLocalSession>[1], 'at'>) {
    const start = new Date(`${date}T${time || '18:00'}`)
    const min = Math.round(Number(minutes.replace(',', '.')))
    if (Number.isNaN(start.getTime())) return setErr('Adj meg érvényes dátumot.')
    if (!min || min < 5 || min > 600) return setErr('Az időtartam 5 és 600 perc között legyen.')
    const end = new Date(start.getTime() + min * 60_000)
    if (end.getTime() > Date.now()) return setErr('Utólag csak már lezajlott edzést lehet felvinni (a vége ne legyen a jövőben).')
    const id = startLocalSession(me!.id, { ...opts, at: { start, end } })
    onClose()
    nav(`/workout/${id}`)
  }

  const names = (ids: string[]) => ids.map((x) => exerciseById(x)?.name).filter(Boolean).slice(0, 4).join(', ')

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div
        className="mx-auto max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700" />
        <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold"><CalendarPlus size={20} className="text-accent" /> Utólagos edzés</h2>
        <p className="mb-3 text-sm text-zinc-400">Ha nem volt nálad a telefon, vagy elfelejtetted rögzíteni. A rekordokba, a sorozatba és a sörszámlálóba is beszámít, de értesítés nem megy ki róla.</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="col-span-2 space-y-1"><span className="label block">Nap</span>
            <input type="date" className="w-full px-3 py-2" value={date} max={ymd(new Date())} onChange={(e) => { setDate(e.target.value); setErr(null) }} />
          </label>
          <label className="space-y-1"><span className="label block">Kezdés</span>
            <input type="time" className="w-full px-3 py-2" value={time} onChange={(e) => { setTime(e.target.value); setErr(null) }} />
          </label>
          <label className="space-y-1"><span className="label block">Időtartam (perc)</span>
            <input inputMode="numeric" className="w-full px-3 py-2" value={minutes} onChange={(e) => { setMinutes(e.target.value); setErr(null) }} />
          </label>
        </div>
        {err && <p className="mt-2 text-sm text-red-400">{err}</p>}

        <h3 className="label mb-2 mt-4">Miből induljunk?</h3>
        <div className="space-y-2">
          <Choice icon={<Plus size={18} />} title="Üres edzés" sub="Gyakorlatonként adod hozzá" onClick={() => go({})} />
          {mine.map((t) => (
            <Choice key={t.id} icon={<ClipboardList size={18} />} title={t.name}
              sub={names([...t.template_exercises].sort((a, b) => a.position - b.position).map((te) => te.exercise_id))}
              onClick={() => go({ template: t })} />
          ))}
          {recent.map((s) => (
            <Choice key={s.id} icon={<HistoryIcon size={18} />} title={`Mint: ${s.name}`}
              sub={`${new Date(s.started_at).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })} · ${names(s.session_exercises.map((se) => se.exercise_id))}`}
              onClick={() => go({ repeat: s })} />
          ))}
        </div>
      </div>
    </div>
  )
}

function Choice({ icon, title, sub, onClick }: { icon: ReactNode; title: string; sub?: string; onClick: () => void }) {
  return (
    <button className="flex w-full items-center gap-3 rounded-2xl border border-line bg-panel-2 p-3 text-left transition active:scale-[0.99]" onClick={onClick}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 text-accent">{icon}</span>
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        {sub && <span className="block truncate text-xs text-zinc-500">{sub}</span>}
      </span>
    </button>
  )
}
