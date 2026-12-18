import { Minus, Plus, Timer, X } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { fmtDuration } from '../lib/format'

/**
 * Pihenőidő-számláló. A befejezés időpontját tároljuk, így újratöltés vagy
 * háttérbe kerülés után is pontos. Gyakorlatonként megjegyzi a beállított időt.
 */
const KEY = 'edzesnaplo.rest'
const DEFAULT_KEY = 'edzesnaplo.restDefault'
const PER_EX_KEY = 'edzesnaplo.restPerExercise'

interface RestState { endAt: number; total: number; exerciseId: string | null }

const listeners = new Set<() => void>()
let state: RestState | null = (() => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null }
})()

function set(next: RestState | null) {
  state = next
  if (next) localStorage.setItem(KEY, JSON.stringify(next))
  else localStorage.removeItem(KEY)
  for (const l of listeners) l()
}

export function defaultRest(): number {
  return Number(localStorage.getItem(DEFAULT_KEY)) || 120
}

function perExercise(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(PER_EX_KEY) ?? '{}') } catch { return {} }
}

export function restFor(exerciseId: string | null): number {
  return (exerciseId && perExercise()[exerciseId]) || defaultRest()
}

let audio: AudioContext | null = null
/** Felhasználói érintésre hívjuk, hogy a böngésző később engedje a hangot. */
function unlockAudio() {
  try {
    audio ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    if (audio.state === 'suspended') void audio.resume()
  } catch { /* nincs hang */ }
}

function beep() {
  try {
    if (!audio) return
    const t = audio.currentTime
    for (const [i, f] of [880, 880, 1320].entries()) {
      const o = audio.createOscillator()
      const g = audio.createGain()
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t + i * 0.25)
      g.gain.exponentialRampToValueAtTime(0.3, t + i * 0.25 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.25 + 0.2)
      o.connect(g).connect(audio.destination)
      o.start(t + i * 0.25)
      o.stop(t + i * 0.25 + 0.22)
    }
  } catch { /* nincs hang */ }
}

export function startRest(exerciseId: string | null, seconds = restFor(exerciseId)) {
  unlockAudio()
  set({ endAt: Date.now() + seconds * 1000, total: seconds, exerciseId })
}

export function stopRest() {
  set(null)
}

function adjust(delta: number) {
  if (!state) return
  const remaining = Math.max(0, state.endAt - Date.now()) / 1000
  const nextRemaining = Math.max(5, remaining + delta)
  const total = Math.max(15, state.total + delta)
  set({ ...state, endAt: Date.now() + nextRemaining * 1000, total })
  // megjegyezzük ehhez a gyakorlathoz (és alapértéknek is, ha nincs gyakorlat)
  if (state.exerciseId) {
    const m = perExercise()
    m[state.exerciseId] = total
    localStorage.setItem(PER_EX_KEY, JSON.stringify(m))
  } else {
    localStorage.setItem(DEFAULT_KEY, String(total))
  }
}

function useRest() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => state)
}

/** Lebegő sáv az edzés képernyő alján. */
export default function RestTimer() {
  const rest = useRest()
  const [now, setNow] = useState(Date.now())
  const [finishedAt, setFinishedAt] = useState<number | null>(null)
  const fired = useRef<number | null>(null)

  useEffect(() => {
    if (!rest) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [rest])

  const remaining = rest ? Math.ceil((rest.endAt - now) / 1000) : 0
  useEffect(() => {
    if (rest && remaining <= 0 && fired.current !== rest.endAt) {
      fired.current = rest.endAt
      beep()
      navigator.vibrate?.([250, 120, 250, 120, 400])
      setFinishedAt(Date.now())
      stopRest()
    }
  }, [rest, remaining])

  useEffect(() => {
    if (!finishedAt) return
    const t = setTimeout(() => setFinishedAt(null), 4000)
    return () => clearTimeout(t)
  }, [finishedAt])

  if (!rest && finishedAt)
    return (
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-xl p-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <div className="card flex items-center justify-center gap-2 border-accent/60 bg-accent/15 py-3 font-semibold text-accent" role="status">
          <Timer size={18} /> Letelt a pihenő – jöhet a következő sorozat!
        </div>
      </div>
    )
  if (!rest)
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-xl justify-end p-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <button
          className="pointer-events-auto flex items-center gap-2 rounded-full border border-line-2 bg-panel-2/95 px-4 py-3 text-sm font-semibold text-zinc-100 shadow-xl shadow-black backdrop-blur active:scale-95"
          onClick={() => startRest(null)}
          aria-label="Pihenő indítása"
        >
          <Timer size={18} className="text-accent" /> Pihenő {fmtDuration(defaultRest())}
        </button>
      </div>
    )

  const pct = Math.max(0, Math.min(1, (rest.endAt - now) / (rest.total * 1000)))
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-xl p-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
      <div className="card overflow-hidden border-line-2 bg-panel-2/95 p-0 shadow-2xl shadow-black backdrop-blur">
        <div className="h-1 bg-accent transition-[width] duration-200" style={{ width: `${pct * 100}%` }} />
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="flex-1">
            <div className="label">Pihenő</div>
            <div className="text-3xl font-bold tabular">{fmtDuration(Math.max(0, remaining))}</div>
          </div>
          <button className="btn-secondary h-11 w-14 px-0" onClick={() => adjust(-15)} aria-label="15 mp-cel kevesebb"><Minus size={16} />15</button>
          <button className="btn-secondary h-11 w-14 px-0" onClick={() => adjust(15)} aria-label="15 mp-cel több"><Plus size={16} />15</button>
          <button className="btn-secondary h-11 px-3" onClick={stopRest} aria-label="Pihenő kihagyása"><X size={18} /></button>
        </div>
      </div>
    </div>
  )
}
