import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

export default function Header({ title, back, right }: { title: ReactNode; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-zinc-800 bg-zinc-950/95 px-3 py-3 backdrop-blur">
      {back && (
        <button className="btn-ghost -ml-1 px-2" onClick={() => nav(-1)} aria-label="Vissza">←</button>
      )}
      <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
      {right}
    </header>
  )
}
