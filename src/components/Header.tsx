import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

export default function Header({ title, back, right }: { title: ReactNode; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-black/80 px-3 py-3 backdrop-blur">
      {back && (
        <button className="icon-btn -ml-1 text-zinc-300" onClick={() => nav(-1)} aria-label="Vissza"><ChevronLeft size={22} strokeWidth={1.75} /></button>
      )}
      <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
      {right}
    </header>
  )
}
