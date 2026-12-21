import { Check, ChevronLeft, CloudOff, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { flush, useSyncState } from '../lib/outbox'

export default function Header({ title, back, right }: { title: ReactNode; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-black/80 px-3 py-3 backdrop-blur">
      {back && (
        <button className="icon-btn -ml-1 text-zinc-300" onClick={() => goBack(nav)} aria-label="Vissza"><ChevronLeft size={22} strokeWidth={1.75} /></button>
      )}
      <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
      <SyncBadge />
      {right}
    </header>
  )
}

/** Vissza: ha az app értesítésből / linkből nyílt és nincs hova visszalépni, a Főoldalra visz. */
export function goBack(nav: ReturnType<typeof useNavigate>) {
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
  if (idx > 0) nav(-1)
  else nav('/', { replace: true })
}

/** Jelzi, ha van még fel nem töltött módosítás (pl. nincs térerő), és rövid „Mentve” jelzést ad, ha minden felment. */
export function SyncBadge() {
  const { pending } = useSyncState()
  const prev = useRef(pending)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    if (prev.current > 0 && pending === 0) {
      setSaved(true)
      const t = setTimeout(() => setSaved(false), 2000)
      prev.current = pending
      return () => clearTimeout(t)
    }
    prev.current = pending
  }, [pending])
  if (!pending && saved) return <span className="flex items-center gap-1 rounded-full border border-accent/40 px-2 py-1 text-xs text-accent"><Check size={14} /> Mentve</span>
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
