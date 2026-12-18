import { useEffect, useState, type ComponentType } from 'react'

const KEY = 'edzesnaplo.chunkReload'

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('Lassú hálózat: időtúllépés')), ms))])

/**
 * Lusta betöltés, ami túléli a gyenge netet és az új verzió kiadását:
 * - a letöltésnek időkorlátja van, és hiba után újrapróbálkozik;
 * - a React.lazy-vel ellentétben a hibát nem jegyzi meg örökre, a következő megnyitáskor újra próbál;
 * - ha a régi oldal már nem létező fájlt kér (új telepítés), 10 percenként legfeljebb egyszer újratölti az oldalt;
 * - preload(): az app indulása után a háttérben előre letölthető.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyRetry<P extends Record<string, any>>(factory: () => Promise<{ default: ComponentType<P> }>) {
  let Mod: ComponentType<P> | null = null
  let pending: Promise<ComponentType<P>> | null = null

  const attempt = async () => {
    let last: unknown
    for (const wait of [0, 800, 2500]) {
      if (wait) await new Promise((r) => setTimeout(r, wait))
      try {
        const m = await withTimeout(factory(), 20000)
        return m.default
      } catch (e) {
        last = e
      }
    }
    throw last
  }

  const load = () => {
    if (Mod) return Promise.resolve(Mod)
    pending ??= attempt().then(
      (m) => { Mod = m; return m },
      (e) => {
        pending = null
        const lastReload = Number(sessionStorage.getItem(KEY)) || 0
        if (navigator.onLine !== false && Date.now() - lastReload > 10 * 60_000) {
          sessionStorage.setItem(KEY, String(Date.now()))
          location.reload()
          return new Promise<never>(() => {})
        }
        throw e
      },
    )
    return pending
  }

  function Lazy(props: P) {
    const [, setTick] = useState(0)
    const [err, setErr] = useState<Error | null>(null)
    useEffect(() => {
      if (Mod) return
      let alive = true
      load().then(() => alive && setTick((t) => t + 1), (e: Error) => alive && setErr(e))
      return () => { alive = false }
    }, [])
    if (Mod) return <Mod {...props} />
    if (err)
      return (
        <div className="space-y-3 p-6">
          <p className="text-zinc-300">Nem sikerült betölteni ezt az oldalt (gyenge a net?).</p>
          <button className="btn" onClick={() => { setErr(null); load().then(() => setTick((t) => t + 1), setErr) }}>Újra</button>
        </div>
      )
    return <p className="p-6 text-zinc-500">Betöltés…</p>
  }
  Lazy.preload = () => { load().catch(() => {}) }
  return Lazy
}
