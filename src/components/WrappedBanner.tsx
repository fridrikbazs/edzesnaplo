import { ChevronRight, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

/** Melyik év összefoglalója aktuális: december 10-től január végéig látszik a főoldalon. */
export function wrappedYear(now = new Date()): number | null {
  if (now.getMonth() === 11 && now.getDate() >= 10) return now.getFullYear()
  if (now.getMonth() === 0) return now.getFullYear() - 1
  return null
}

export default function WrappedBanner({ year }: { year: number }) {
  return (
    <Link to={`/wrapped/${year}`} className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-fuchsia-700/60 to-indigo-900/60 px-4 py-3 text-sm font-semibold text-white active:scale-[0.99]">
      <Sparkles size={18} className="shrink-0 text-amber-300" />
      <span className="flex-1">A te {year}-od: Wrapped</span>
      <ChevronRight size={17} className="text-white/60" />
    </Link>
  )
}
