import { ArrowLeftRight, Search, Star } from 'lucide-react'
import { substitutes } from '../lib/patterns'
import { useBackToClose } from './Dialogs'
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
  useBackToClose(onClose)
  const [best, ...rest] = substitutes(ex, exercises, prev ? new Set(Object.keys(prev)) : undefined).slice(0, 12)
  const lastOf = (e: Exercise) => {
    const last = prev?.[e.id]
    return last && last.length > 0 ? describeSet(e, last[last.length - 1]) : null
  }
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div className="mx-auto max-h-[80dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700" />
        <h2 className="flex items-center gap-2 text-lg font-semibold"><ArrowLeftRight size={18} className="text-accent" /> Helyettesítés: {ex.name}</h2>
        <p className="mb-3 text-sm text-zinc-500">Foglalt a gép? A választott gyakorlat a helyére kerül, a sorozatokat már ahhoz írod be.</p>
        {best && (
          <button className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-accent/50 bg-accent/10 p-3 text-left active:scale-[0.99]" onClick={() => onPick(best.exercise)}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-black"><Star size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium uppercase tracking-wide text-accent">Ajánlott csere</span>
              <span className="block font-semibold">{best.exercise.name}</span>
              <span className="block text-xs text-zinc-400">{best.exercise.equipment} · {best.reason}</span>
              {lastOf(best.exercise) && <span className="block text-xs text-emerald-400/80">Legutóbb: {lastOf(best.exercise)}</span>}
            </span>
          </button>
        )}
        {rest.length > 0 && <h3 className="label mb-1">Más lehetőségek</h3>}
        <ul className="divide-y divide-line">
          {rest.map(({ exercise: e, reason }) => (
            <li key={e.id}>
              <button className="flex w-full items-center justify-between gap-3 py-3 text-left active:bg-white/5" onClick={() => onPick(e)}>
                <span className="min-w-0">
                  <span className="block font-medium">{e.name}</span>
                  <span className="block text-xs text-zinc-500">{e.equipment} · {reason}</span>
                  {lastOf(e) && <span className="block text-xs text-emerald-400/80">Legutóbb: {lastOf(e)}</span>}
                </span>
              </button>
            </li>
          ))}
          {!best && <li className="py-4 text-zinc-500">Ehhez a gyakorlathoz nincs javaslat.</li>}
        </ul>
        <button className="btn-secondary mt-3 w-full" onClick={onSearch}><Search size={16} /> Másik gyakorlat keresése</button>
      </div>
    </div>
  )
}
