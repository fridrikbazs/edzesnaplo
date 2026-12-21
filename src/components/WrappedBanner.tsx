import { Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

/** Melyik év összefoglalója aktuális: december 10-től január végéig látszik a főoldalon. */
export function wrappedYear(now = new Date()): number | null {
  if (now.getMonth() === 11 && now.getDate() >= 10) return now.getFullYear()
  if (now.getMonth() === 0) return now.getFullYear() - 1
  return null
}

export default function WrappedBanner({ year }: { year: number }) {
  return (
    <Link to={`/wrapped/${year}`} className="relative block overflow-hidden rounded-2xl bg-gradient-to-br from-fuchsia-600 via-purple-700 to-indigo-900 p-4 text-white active:scale-[0.99]">
      <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/15 blur-2xl" />
      <div className="flex items-center gap-3">
        <Sparkles size={26} className="shrink-0 text-amber-300" />
        <div>
          <div className="text-lg font-black">A te {year}-od – Wrapped</div>
          <div className="text-sm text-white/80">Számok, kedvencek, rekordok és a csapat. Nézd meg!</div>
        </div>
      </div>
    </Link>
  )
}
