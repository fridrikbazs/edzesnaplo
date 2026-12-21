import { ChevronDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import type { FindingKind, Review } from '../lib/review'

/** Pontszám szerinti színvilág: arany (kiváló) → sárga → narancs → piros. */
function tier(v: number) {
  if (v >= 4.5) return { from: '#fde68a', to: '#f59e0b', text: 'text-amber-300', pill: 'bg-amber-400/15 border-amber-300/40', glow: 'drop-shadow(0 0 4px rgba(251,191,36,.55))' }
  if (v >= 3.5) return { from: '#fef08a', to: '#eab308', text: 'text-yellow-300', pill: 'bg-yellow-400/10 border-yellow-300/30', glow: 'none' }
  if (v >= 2.5) return { from: '#fdba74', to: '#f97316', text: 'text-orange-300', pill: 'bg-orange-400/10 border-orange-300/30', glow: 'none' }
  return { from: '#fca5a5', to: '#ef4444', text: 'text-red-300', pill: 'bg-red-400/10 border-red-300/30', glow: 'none' }
}

const STAR = 'M12 2.2l2.95 6.2 6.8.83-5 4.7 1.3 6.74L12 17.4l-6.05 3.27 1.3-6.74-5-4.7 6.8-.83z'

/** 1–5 csillag félcsillaggal, a pontszám szerint színezve (arany színátmenet, kiválónál ragyogás), mellette a szám. */
export function Stars({ value, size = 14, showValue = true }: { value: number; size?: number; showValue?: boolean }) {
  const id = useId().replace(/:/g, '')
  const t = tier(value)
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`${String(value).replace('.', ',')} / 5 csillag`}>
      <span className="inline-flex items-center gap-px" style={{ filter: t.glow }}>
        {[1, 2, 3, 4, 5].map((i) => {
          const fill = value >= i ? 1 : value >= i - 0.5 ? 0.5 : 0
          return (
            <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
              <defs>
                <linearGradient id={`g${id}${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={t.from} />
                  <stop offset="1" stopColor={t.to} />
                </linearGradient>
                <clipPath id={`c${id}${i}`}><rect x="0" y="0" width={24 * fill} height="24" /></clipPath>
              </defs>
              <path d={STAR} fill="#27272a" stroke="#3f3f46" strokeWidth="1" strokeLinejoin="round" />
              {fill > 0 && <path d={STAR} fill={`url(#g${id}${i})`} stroke={t.to} strokeWidth="1" strokeLinejoin="round" clipPath={`url(#c${id}${i})`} />}
            </svg>
          )
        })}
      </span>
      {showValue && (
        <span className={`rounded-full border px-1.5 text-[11px] font-semibold leading-[18px] tabular ${t.text} ${t.pill}`}>
          {value.toLocaleString('hu-HU', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
        </span>
      )}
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
