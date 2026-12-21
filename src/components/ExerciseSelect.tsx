import { ChevronDown, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { groupOf } from '../lib/anatomy'
import type { Exercise } from '../lib/types'
import { useBackToClose } from './Dialogs'
import ExerciseFigure from './ExerciseFigure'

/**
 * Gyakorlatválasztó a natív lista helyett: felül a leggyakoribbak gyors chipként,
 * a „Másik…” gomb alulról felcsúszó listát nyit keresővel (a sorrend a gyakoriság).
 */
export default function ExerciseSelect({ options, value, onChange, counts }: {
  /** gyakoriság szerint rendezve */
  options: Exercise[]
  value: Exercise | undefined
  onChange: (id: string) => void
  /** hány alkalommal csináltad (a listában jelenik meg) */
  counts?: Map<string, number>
}) {
  const [open, setOpen] = useState(false)
  const top = options.slice(0, 6)
  const inTop = value && top.some((e) => e.id === value.id)
  return (
    <div className="space-y-2">
      <button className="flex w-full items-center gap-3 rounded-2xl border border-line-2 bg-panel-2 p-2 pr-3 text-left active:bg-white/5" onClick={() => setOpen(true)}>
        {value && <ExerciseFigure ex={value} className="h-11 w-11 shrink-0 rounded-xl bg-black/40" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{value?.name ?? 'Válassz gyakorlatot'}</span>
          {value && <span className="block truncate text-xs text-zinc-500">{groupOf(value)}{counts?.get(value.id) ? ` · ${counts.get(value.id)}× csináltad` : ''}</span>}
        </span>
        <ChevronDown size={18} className="shrink-0 text-zinc-400" />
      </button>
      {top.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {top.map((e) => (
            <button key={e.id} className={`${value?.id === e.id ? 'chip-on' : 'chip'} max-w-[48%] truncate text-xs`} onClick={() => onChange(e.id)}>{e.name}</button>
          ))}
          {!inTop && value && <span className="chip-on max-w-[48%] truncate text-xs">{value.name}</span>}
        </div>
      )}
      {open && <Sheet options={options} value={value} counts={counts} onClose={() => setOpen(false)} onPick={(id) => { onChange(id); setOpen(false) }} />}
    </div>
  )
}

function Sheet({ options, value, counts, onClose, onPick }: {
  options: Exercise[]; value: Exercise | undefined; counts?: Map<string, number>; onClose: () => void; onPick: (id: string) => void
}) {
  useBackToClose(onClose)
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const n = q.trim().toLocaleLowerCase('hu')
    return n ? options.filter((e) => `${e.name} ${e.name_en ?? ''} ${groupOf(e)}`.toLocaleLowerCase('hu').includes(n)) : options
  }, [q, options])
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div className="mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col rounded-t-3xl border-t border-line-2 bg-panel"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-zinc-700" />
        <div className="flex items-center gap-2 p-3 pb-2">
          <h2 className="flex-1 font-semibold">Melyik gyakorlat?</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Bezárás"><X size={20} /></button>
        </div>
        <label className="relative mx-3 mb-2 block">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input className="w-full pl-9" placeholder="Keresés…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="label px-4 pb-1">{q ? `${list.length} találat` : 'Leggyakoribb elöl'}</div>
        <ul className="flex-1 overflow-y-auto px-2 pb-3">
          {list.map((e) => (
            <li key={e.id}>
              <button className={`flex w-full items-center gap-3 rounded-2xl p-2 text-left active:bg-white/5 ${value?.id === e.id ? 'bg-accent/10' : ''}`} onClick={() => onPick(e.id)}>
                <ExerciseFigure ex={e} className="h-10 w-10 shrink-0 rounded-xl bg-panel-2" />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-medium ${value?.id === e.id ? 'text-accent' : ''}`}>{e.name}</span>
                  <span className="block truncate text-xs text-zinc-500">{groupOf(e)}{e.name_en ? ` · ${e.name_en}` : ''}</span>
                </span>
                {counts?.get(e.id) ? <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-xs tabular text-zinc-400">{counts.get(e.id)}×</span> : null}
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="p-4 text-sm text-zinc-500">Nincs ilyen gyakorlat a rögzítettek között.</li>}
        </ul>
      </div>
    </div>
  )
}
