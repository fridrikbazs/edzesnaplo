import { ArrowLeftRight, Search } from 'lucide-react'
import { substitutes } from '../lib/patterns'
import { describeSet } from '../lib/format'
import { useApp } from '../lib/store'
import type { Exercise, WorkoutSet } from '../lib/types'

/** Alulról felcsúszó lista: mivel váltható ki a gyakorlat (pl. ha foglalt a gép). */
export default function SubstituteSheet({ ex, prev, onPick, onSearch, onClose }: {
  ex: Exercise
  prev?: Record<string, WorkoutSet[]>
  onPick: (e: Exercise) => void
  onSearch: () => void
  onClose: () => void
}) {
  const { exercises } = useApp()
  const list = substitutes(ex, exercises).slice(0, 12)
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div className="mx-auto max-h-[80dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700" />
        <h2 className="flex items-center gap-2 text-lg font-semibold"><ArrowLeftRight size={18} className="text-accent" /> Helyettesítés: {ex.name}</h2>
        <p className="mb-3 text-sm text-zinc-500">Foglalt a gép? Válassz egyet, és a helyére kerül, a sorozatokat már ahhoz írod be.</p>
        <ul className="divide-y divide-line">
          {list.map(({ exercise: e, reason }) => {
            const last = prev?.[e.id]
            return (
              <li key={e.id}>
                <button className="flex w-full items-center justify-between gap-3 py-3 text-left active:bg-white/5" onClick={() => onPick(e)}>
                  <span className="min-w-0">
                    <span className="block font-medium">{e.name}</span>
                    <span className="block text-xs text-zinc-500">{e.equipment} · {reason}</span>
                    {last && last.length > 0 && <span className="block text-xs text-emerald-400/80">Legutóbb: {describeSet(e, last[last.length - 1])}</span>}
                  </span>
                </button>
              </li>
            )
          })}
          {list.length === 0 && <li className="py-4 text-zinc-500">Ehhez a gyakorlathoz nincs javaslat.</li>}
        </ul>
        <button className="btn-secondary mt-3 w-full" onClick={onSearch}><Search size={16} /> Másik gyakorlat keresése</button>
      </div>
    </div>
  )
}
