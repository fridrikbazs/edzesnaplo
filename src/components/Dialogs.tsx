/**
 * Saját megerősítő ablak, választó lap és felugró üzenet (toast) a böngésző
 * szürke confirm/alert ablakai helyett. Bárhonnan hívható: confirmDialog(), choose(), toast().
 * A <DialogHost /> egyszer van kirakva az app gyökerében.
 */
import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'

type Choice = { value: string; label: string; tone?: 'primary' | 'danger' | 'plain' }
type DialogReq = { id: number; title: string; body?: ReactNode; choices: Choice[]; resolve: (v: string | null) => void }
type ToastReq = { id: number; text: ReactNode; tone: 'info' | 'ok' | 'error'; action?: { label: string; run: () => void }; ms: number }

let dialogs: DialogReq[] = []
let toasts: ToastReq[] = []
let seq = 0
const listeners = new Set<() => void>()
let snap = { dialogs, toasts }
const emit = () => {
  snap = { dialogs, toasts }
  for (const l of listeners) l()
}

/** Több lehetőséges kérdés. null, ha bezárták (háttérre koppintás / vissza gomb). */
export function choose(title: string, choices: Choice[], body?: ReactNode): Promise<string | null> {
  return new Promise((resolve) => {
    dialogs = [...dialogs, { id: ++seq, title, body, choices, resolve }]
    emit()
  })
}

/** Igen/nem kérdés. A veszélyes művelet gombja piros. */
export async function confirmDialog(title: string, opts: { body?: ReactNode; ok?: string; cancel?: string; danger?: boolean } = {}): Promise<boolean> {
  const v = await choose(title, [
    { value: 'ok', label: opts.ok ?? 'Rendben', tone: opts.danger ? 'danger' : 'primary' },
    { value: 'cancel', label: opts.cancel ?? 'Mégse', tone: 'plain' },
  ], opts.body)
  return v === 'ok'
}

/** Rövid üzenet alul, opcionálisan „Visszavonás” gombbal. */
export function toast(text: ReactNode, opts: { tone?: ToastReq['tone']; action?: ToastReq['action']; ms?: number } = {}) {
  const t: ToastReq = { id: ++seq, text, tone: opts.tone ?? 'info', action: opts.action, ms: opts.ms ?? (opts.action ? 5000 : 2500) }
  toasts = [...toasts.slice(-1), t]
  emit()
  setTimeout(() => dismissToast(t.id), t.ms)
}

function dismissToast(id: number) {
  if (!toasts.some((t) => t.id === id)) return
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

function close(d: DialogReq, v: string | null, viaBack = false) {
  if (!dialogs.some((x) => x.id === d.id)) return
  dialogs = dialogs.filter((x) => x.id !== d.id)
  emit()
  if (viaBack) return d.resolve(v)
  // gombbal zárva az ablak a saját előzmény-bejegyzését leveszi (history.back);
  // megvárjuk, hogy a hívó esetleges navigálása ne keveredjen össze vele
  let t: ReturnType<typeof setTimeout>
  const done = () => { window.removeEventListener('popstate', done); clearTimeout(t); d.resolve(v) }
  window.addEventListener('popstate', done)
  t = setTimeout(done, 400)
}

/**
 * Android / böngésző vissza gomb: ha nyitva van egy alsó lap vagy ablak, a vissza gomb
 * azt zárja be, nem az egész oldalt hagyja el.
 */
export function useBackToClose(onClose: () => void, enabled = true) {
  const ref = useRef(onClose)
  ref.current = onClose
  useEffect(() => {
    if (!enabled) return
    const marker = `${Date.now()}-${Math.random()}`
    window.history.pushState({ ...(window.history.state ?? {}), sheet: marker }, '')
    let popped = false
    const onPop = () => {
      if (window.history.state?.sheet === marker) return
      popped = true
      window.removeEventListener('popstate', onPop)
      ref.current()
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      // ha gombbal zárták be, a betett előzmény-bejegyzést is levesszük (egy pillanattal később,
      // hogy ha a bezárással együtt navigálás is történt, azt ne vonjuk vissza)
      if (!popped) setTimeout(() => { if (window.history.state?.sheet === marker) window.history.back() }, 0)
    }
  }, [enabled])
}

function DialogView({ d }: { d: DialogReq }) {
  useBackToClose(() => close(d, null, true))
  const cls = { primary: 'btn', danger: 'btn bg-red-500 text-white', plain: 'btn-secondary' } as const
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70" onClick={() => close(d, null)}>
      <div
        role="dialog"
        aria-modal="true"
        className="mx-auto w-full max-w-xl space-y-3 rounded-t-3xl border-t border-line-2 bg-panel p-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-zinc-700" />
        <h2 className="text-lg font-semibold">{d.title}</h2>
        {d.body && <div className="text-sm text-zinc-400">{d.body}</div>}
        <div className="space-y-2 pt-1">
          {d.choices.map((c) => (
            <button key={c.value} className={`${cls[c.tone ?? 'plain']} w-full`} onClick={() => close(d, c.value)}>{c.label}</button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function DialogHost() {
  const s = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => snap)
  const icon = { info: <Info size={18} className="shrink-0 text-zinc-400" />, ok: <CircleCheck size={18} className="shrink-0 text-accent" />, error: <CircleAlert size={18} className="shrink-0 text-red-400" /> }
  return (
    <>
      {s.dialogs.slice(-1).map((d) => <DialogView key={d.id} d={d} />)}
      <div className="pointer-events-none fixed inset-x-0 z-50 mx-auto max-w-xl space-y-2 px-3" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 84px)' }}>
        {s.toasts.map((t) => (
          <div key={t.id} role="status" className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-line-2 bg-zinc-900/95 px-3 py-2.5 text-sm shadow-2xl backdrop-blur">
            {icon[t.tone]}
            <span className="flex-1">{t.text}</span>
            {t.action && (
              <button className="shrink-0 font-semibold text-accent" onClick={() => { t.action!.run(); dismissToast(t.id) }}>{t.action.label}</button>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
