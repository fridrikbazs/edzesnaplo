import { ChevronLeft, CloudOff, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { flush, useSyncState } from '../lib/outbox'

export default function Header({ title, back, right }: { title: ReactNode; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-black/80 px-3 py-3 backdrop-blur">
      {back && (
        <button className="icon-btn -ml-1 text-zinc-300" onClick={() => nav(-1)} aria-label="Vissza"><ChevronLeft size={22} strokeWidth={1.75} /></button>
      )}
      <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
      <SyncBadge />
      {right}
    </header>
  )
}

/** Jelzi, ha van még fel nem töltött módosítás (pl. nincs térerő). */
function SyncBadge() {
  const { pending } = useSyncState()
  if (!pending) return null
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  return (
    <button
      className="flex items-center gap-1 rounded-full border border-amber-400/40 px-2 py-1 text-xs text-amber-300"
      onClick={() => void flush()}
      title="Ezek a változások még csak a telefonon vannak meg, net esetén automatikusan feltöltődnek."
    >
      {offline ? <CloudOff size={14} /> : <RefreshCw size={14} className="animate-spin [animation-duration:2s]" />}
      {offline ? 'Offline' : 'Mentés'} · {pending}
    </button>
  )
}
