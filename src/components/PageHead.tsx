import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSwipeTabs } from '../lib/swipe'
import { SyncBadge } from './Header'

/** Oldal-fejléc: hero kártya halvány zöld fénnyel és nagy, halvány háttér-ikonnal. */
export function PageHead({ icon: Icon, title, eyebrow, sub, right }: { icon: LucideIcon; title: string; eyebrow?: string; sub?: string; right?: ReactNode }) {
  return (
    <section className="relative mx-3 mt-3 overflow-hidden rounded-3xl border border-line bg-panel px-4 py-5">
      <div className="pointer-events-none absolute -right-14 -top-20 h-52 w-52 rounded-full bg-accent/15 blur-3xl" />
      <Icon size={110} strokeWidth={1} className="pointer-events-none absolute -bottom-7 right-2 text-white/[0.05]" />
      <div className="relative flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {eyebrow && <div className="label text-accent/80">{eyebrow}</div>}
          <h1 className="mt-0.5 truncate text-[26px] font-extrabold leading-tight">{title}</h1>
          {sub && <p className="mt-1 pr-14 text-sm leading-snug text-zinc-400">{sub}</p>}
        </div>
        <SyncBadge />
        {right}
      </div>
    </section>
  )
}

/** Fülek egységesen: lekerekített sáv, a kijelölt kitöltve (a Profil mintájára). Oldalra húzással is lehet váltani. */
export function Segmented<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; icon: LucideIcon; badge?: ReactNode }[]; value: T; onChange: (id: T) => void }) {
  useSwipeTabs(tabs.map((t) => t.id), value, onChange)
  return (
    <div className={`grid gap-1 rounded-2xl border border-line bg-panel p-1`} style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${value === t.id ? 'bg-accent/15 text-accent' : 'text-zinc-400'}`}>
          <t.icon size={18} strokeWidth={1.75} />{t.label}{t.badge}
        </button>
      ))}
    </div>
  )
}
