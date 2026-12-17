import { useMemo, useState } from 'react'
import { useApp } from '../lib/store'
import type { Exercise } from '../lib/types'

/** Keresés magyar és angol névben, ékezettől függetlenül. */
export function matches(e: Exercise, q: string): boolean {
  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const n = norm(q.trim())
  return !n || norm(e.name).includes(n) || norm(e.name_en ?? '').includes(n)
}

/** Teljes képernyős gyakorlatválasztó kereséssel. */
export default function ExercisePicker({ onPick, onClose }: { onPick: (e: Exercise) => void; onClose: () => void }) {
  const { exercises } = useApp()
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<string | null>(null)
  const muscles = useMemo(() => [...new Set(exercises.map((e) => e.muscle))].sort(), [exercises])
  const list = exercises.filter(
    (e) => (!muscle || e.muscle === muscle) && matches(e, q),
  )
  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-zinc-950">
      <div className="flex items-center gap-2 border-b border-zinc-800 p-3">
        <input autoFocus className="flex-1" placeholder="Keresés…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-ghost" onClick={onClose}>Mégse</button>
      </div>
      <div className="flex gap-2 overflow-x-auto p-3">
        <button className={muscle ? 'chip' : 'chip-on'} onClick={() => setMuscle(null)}>Mind</button>
        {muscles.map((m) => (
          <button key={m} className={muscle === m ? 'chip-on' : 'chip'} onClick={() => setMuscle(m)}>{m}</button>
        ))}
      </div>
      <ul className="flex-1 overflow-y-auto px-3 pb-6">
        {list.map((e) => (
          <li key={e.id}>
            <button className="w-full border-b border-zinc-900 py-3 text-left" onClick={() => onPick(e)}>
              <div className="font-medium">{e.name}</div>
              <div className="text-sm text-zinc-500">{e.name_en && <span className="italic">{e.name_en} · </span>}{e.muscle} · {e.equipment}</div>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="py-6 text-center text-zinc-500">Nincs találat. Újat a Gyakorlatok fülön adhatsz hozzá.</li>}
      </ul>
    </div>
  )
}
