import { ChevronDown, Star, StarHalf } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { FindingKind, Review } from '../lib/review'

/** 1–5 csillag félcsillaggal, egyszínű (zöld). */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-px text-accent" aria-label={`${String(value).replace('.', ',')} / 5 csillag`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="relative inline-flex" style={{ width: size, height: size }}>
          <Star size={size} strokeWidth={1.75} className="absolute text-zinc-700" />
          {value >= i ? <Star size={size} strokeWidth={1.75} className="absolute fill-current" />
            : value >= i - 0.5 ? <StarHalf size={size} strokeWidth={1.75} className="absolute fill-current" /> : null}
        </span>
      ))}
    </span>
  )
}

const TAG: Record<FindingKind, { label: string; cls: string }> = {
  good: { label: 'rendben', cls: 'text-accent border-accent/30' },
  low: { label: 'kevés', cls: 'text-amber-300 border-amber-400/30' },
  high: { label: 'sok', cls: 'text-red-300 border-red-400/30' },
  tip: { label: 'tipp', cls: 'text-zinc-300 border-line-2' },
}

/** Összecsukható értékelés: alapból csak a csillagok és egy rövid mondat látszik. */
export default function ReviewCard({ review, title = 'Értékelés', children }: { review: Review; title?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const issues = review.findings.filter((f) => f.kind !== 'good').length
  return (
    <section className="card p-0">
      <button className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <div className="min-w-0 flex-1">
          <div className="label">{title}</div>
          <div className="mt-0.5 flex items-center gap-2">
            <Stars value={review.stars} size={16} />
            <span className="truncate text-sm text-zinc-300">{review.headline}</span>
          </div>
        </div>
        <span className="shrink-0 text-xs text-zinc-500">{issues ? `${issues} javaslat` : 'részletek'}</span>
        <ChevronDown size={18} className={`shrink-0 text-zinc-500 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-line px-4 py-3">
          <ul className="space-y-2">
            {review.findings.map((f, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className={`mt-0.5 w-16 shrink-0 rounded-full border px-1.5 py-px text-center text-[11px] ${TAG[f.kind].cls}`}>{TAG[f.kind].label}</span>
                <span className="text-zinc-300">{f.text}</span>
              </li>
            ))}
          </ul>
          {children}
          <p className="text-[11px] text-zinc-600">Általános edzéselméleti irányelvek alapján (heti sorozatszám, gyakoriság, pihenő, egyensúly, fejlődés). Iránymutatás, nem kötelező szabály.</p>
        </div>
      )}
    </section>
  )
}
