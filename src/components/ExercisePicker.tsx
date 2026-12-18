import { useBackToClose } from './Dialogs'
import { Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EQUIPMENT_ORDER, GROUPS, groupOf, howTo, targetsOf } from '../lib/anatomy'
import { PATTERNS, patternsOf } from '../lib/patterns'
import { useApp } from '../lib/store'
import type { Exercise } from '../lib/types'
import BodyMap from './BodyMap'
import ExerciseFigure from './ExerciseFigure'

/** Keresés magyar és angol névben, ékezettől függetlenül. */
export function matches(e: Exercise, q: string): boolean {
  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const n = norm(q.trim())
  return !n || norm(e.name).includes(n) || norm(e.name_en ?? '').includes(n)
}

/** Kis rajz egy gyakorlathoz: a kivitelezés és a dolgozó izmok. */
export function ExerciseIcon({ ex }: { ex: Exercise }) {
  return <ExerciseFigure ex={ex} className="h-12 w-12 shrink-0 rounded-lg bg-panel-2" />
}

const groupLabel = (id: string) => GROUPS.find((g) => g.id === id)?.label ?? id

/** Teljes képernyős gyakorlatválasztó: izomcsoport, azon belül eszköz szerinti bontás. Koppintásra bemutató. */
export default function ExercisePicker({ onPick, onClose }: { onPick: (e: Exercise) => void; onClose: () => void }) {
  const { exercises } = useApp()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<string | null>(null)
  const [equip, setEquip] = useState<string[]>([])
  const [preview, setPreview] = useState<Exercise | null>(null)
  useBackToClose(onClose)

  const withGroup = useMemo(() => exercises.map((e) => ({ e, g: groupOf(e), hl: targetsOf(e) })), [exercises])
  const groups = GROUPS.filter((g) => withGroup.some((x) => x.g === g.id))
  const inGroup = withGroup.filter((x) => (!group || x.g === group) && matches(x.e, q))
  const equipments = EQUIPMENT_ORDER.filter((eq) => inGroup.some((x) => x.e.equipment === eq))
  const list = inGroup.filter((x) => !equip.length || equip.includes(x.e.equipment))

  // csoport kiválasztva: eszköz szerinti bontás; különben izomcsoport szerinti
  const sections = useMemo(() => {
    const key = (x: (typeof list)[number]) => (group ? x.e.equipment : x.g)
    const order = group ? EQUIPMENT_ORDER : GROUPS.map((g) => g.id)
    const m = new Map<string, typeof list>()
    for (const x of list) m.set(key(x), [...(m.get(key(x)) ?? []), x])
    return [...m.entries()].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99))
  }, [list, group])

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-black">
      <div className="flex items-center gap-2 border-b border-line p-3">
        <input autoFocus className="flex-1" placeholder="Keresés (magyarul vagy angolul)…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-ghost" onClick={onClose}>Mégse</button>
      </div>
      <div className="space-y-2 border-b border-line px-3 py-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {[{ id: null as string | null, label: 'Mind' }, ...groups].map((g) => (
            <button key={g.id ?? 'all'} onClick={() => setGroup(g.id)} aria-pressed={group === g.id} className={group === g.id ? 'chip-on' : 'chip'}>{g.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <span className="shrink-0 text-[11px] uppercase tracking-wider text-zinc-600">Eszköz</span>
          {equipments.map((eq) => {
            const on = equip.includes(eq)
            return (
              <button key={eq} aria-pressed={on} onClick={() => setEquip(on ? equip.filter((x) => x !== eq) : [...equip, eq])}
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${on ? 'border-accent/60 bg-accent/10 text-accent' : 'border-line text-zinc-400'}`}>{eq}</button>
            )
          })}
          {equip.length > 0 && <button className="shrink-0 px-1 text-xs text-zinc-500 underline" onClick={() => setEquip([])}>törlés</button>}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-6">
        {sections.map(([title, items]) => (
          <section key={title} className="pt-3">
            <h3 className="label mb-1">{group ? title : groupLabel(title)} <span className="text-zinc-600">· {items.length}</span></h3>
            <ul className="card divide-y divide-line p-0">
              {items.map(({ e }) => (
                <li key={e.id} className="flex items-center">
                  <button className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left active:bg-white/5" onClick={() => setPreview(e)}>
                    <ExerciseIcon ex={e} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{e.name}</span>
                      <span className="block truncate text-xs text-zinc-500">{e.name_en && <span className="italic">{e.name_en} · </span>}{e.equipment}</span>
                    </span>
                  </button>
                  <button className="icon-btn mr-1 shrink-0 text-accent" onClick={() => onPick(e)} aria-label={`${e.name} hozzáadása`}><Plus size={20} /></button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {list.length === 0 && <p className="py-6 text-center text-zinc-500">Nincs találat. Újat a Gyakorlatok fülön adhatsz hozzá.</p>}
      </div>
      {preview && <ExercisePreview ex={preview} onAdd={() => { onPick(preview); setPreview(null) }} onClose={() => setPreview(null)} />}
    </div>
  )
}

/** Bemutató ablak: stilizált alak a célizmokkal, rövid leírás, hozzáadás gomb. */
export function ExercisePreview({ ex, onAdd, onClose, addLabel = 'Hozzáadás' }: { ex: Exercise; onAdd?: () => void; onClose: () => void; addLabel?: string }) {
  useBackToClose(onClose)
  const hl = targetsOf(ex)
  const pattern = patternsOf(ex.name)[0]
  const text = howTo(ex)
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/70" onClick={onClose}>
      <div className="mx-auto max-h-[90dvh] w-full max-w-xl space-y-3 overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold">{ex.name}</h2>
            {ex.name_en && <p className="text-sm italic text-zinc-500">{ex.name_en}</p>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Bezárás"><X size={20} /></button>
        </div>
        <div className="flex items-center gap-2">
          <ExerciseFigure ex={ex} detailed className="aspect-square w-3/5 shrink-0 rounded-2xl bg-panel-2" />
          <BodyMap highlight={hl} className="w-2/5 select-none" />
        </div>
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-zinc-500">
          <span>halvány: kiinduló helyzet · éles: végállás · nyíl: mozgás iránya</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#34d399]" /> fő izom</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#1f6b52]" /> segítő izom</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="chip text-xs">{groupLabel(groupOf(ex))}</span>
          <span className="chip text-xs">{ex.equipment}</span>
          {pattern && <span className="chip text-xs">{PATTERNS[pattern].label}</span>}
        </div>
        {text && <p className="text-sm text-zinc-300">{text}</p>}
        {onAdd && <button className="btn w-full" onClick={onAdd}><Plus size={18} /> {addLabel}</button>}
      </div>
    </div>
  )
}
