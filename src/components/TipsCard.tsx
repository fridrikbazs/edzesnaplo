import { CircleAlert, Lightbulb, Wind } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { howTo, targetsOf } from '../lib/anatomy'
import { tipsFor } from '../lib/tips'
import type { Exercise } from '../lib/types'
import BodyMap from './BodyMap'
import { useBackToClose } from './Dialogs'
import ExerciseFigure from './ExerciseFigure'

/** Mire figyelj / gyakori hibák / légzés egy gyakorlatnál. */
export function TipsList({ ex }: { ex: Exercise }) {
  const t = tipsFor(ex)
  if (!t) return null
  return (
    <div className="space-y-3 text-sm">
      <div>
        <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-accent"><Lightbulb size={14} /> Mire figyelj</div>
        <ul className="space-y-1">{t.cues.map((c) => <li key={c} className="flex gap-2 text-zinc-200"><span className="text-accent">•</span>{c}</li>)}</ul>
      </div>
      <div>
        <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-300"><CircleAlert size={14} /> Gyakori hibák</div>
        <ul className="space-y-1">{t.mistakes.map((c) => <li key={c} className="flex gap-2 text-zinc-300"><span className="text-amber-300">•</span>{c}</li>)}</ul>
      </div>
      {t.breath && <p className="flex gap-2 text-zinc-400"><Wind size={16} className="mt-0.5 shrink-0 text-sky-300" />{t.breath}</p>}
    </div>
  )
}

/** Alsó lap edzés közben: ábra, célizmok és technikai tippek. */
export function TipsSheet({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  useBackToClose(onClose)
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div className="mx-auto max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700" />
        <h2 className="text-lg font-semibold">{ex.name}</h2>
        {ex.name_en && <p className="mb-2 text-xs italic text-zinc-500">{ex.name_en}</p>}
        <div className="mb-3 flex items-center gap-2">
          <ExerciseFigure ex={ex} detailed className="aspect-square w-1/2 shrink-0 rounded-2xl bg-panel-2" />
          <BodyMap highlight={targetsOf(ex)} className="w-1/2 select-none" />
        </div>
        {howTo(ex) && <p className="mb-3 text-sm text-zinc-400">{howTo(ex)}</p>}
        <TipsList ex={ex} />
        <button className="btn-secondary mt-4 w-full" onClick={onClose}>Bezárás</button>
      </div>
    </div>
  )
}

/**
 * Gyakorlatnév, ami koppintásra vagy hosszú nyomásra megnyitja az ábrát és a technikai tippeket.
 * (A hosszú nyomásnál a telefon szövegkijelölését és helyi menüjét letiltjuk.)
 */
export function ExerciseName({ ex, className = '', children }: { ex: Exercise; className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fired = useRef(false)
  const clear = () => { if (timer.current) clearTimeout(timer.current); timer.current = null }
  return (
    <>
      <button
        type="button"
        className={`select-none text-left [-webkit-touch-callout:none] active:opacity-70 ${className}`}
        title="Koppints vagy nyomd hosszan: ábra és technika"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={() => {
          fired.current = false
          clear()
          timer.current = setTimeout(() => { fired.current = true; navigator.vibrate?.(20); setOpen(true) }, 450)
        }}
        onPointerUp={clear}
        onPointerLeave={clear}
        onPointerCancel={clear}
        onClick={() => { if (!fired.current) setOpen(true) }}
      >
        {children ?? ex.name}
      </button>
      {open && <TipsSheet ex={ex} onClose={() => setOpen(false)} />}
    </>
  )
}
