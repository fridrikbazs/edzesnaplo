import { lazy, type ComponentType } from 'react'

const KEY = 'edzesnaplo.chunkReload'

/**
 * Lusta betöltés, ami túléli az új verzió kiadását: ha a régi oldal már nem létező
 * fájlt kérne (új telepítés után a szerveren más a neve), egyszer újratölti az oldalt,
 * így a friss verzió töltődik be. Ez okozta, hogy a Statisztika néha csak frissítésre jött be.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyRetry<T extends ComponentType<any>>(factory: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const m = await factory()
      sessionStorage.removeItem(KEY)
      return m
    } catch (e) {
      // egy gyors második próbálkozás (pl. pillanatnyi hálózati hiba)
      try {
        await new Promise((r) => setTimeout(r, 800))
        return await factory()
      } catch {
        if (!sessionStorage.getItem(KEY)) {
          sessionStorage.setItem(KEY, '1')
          location.reload()
          return new Promise<{ default: T }>(() => {})
        }
        throw e
      }
    }
  })
}
