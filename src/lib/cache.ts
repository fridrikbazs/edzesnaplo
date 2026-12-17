/** Egyszerű helyi gyorsítótár (localStorage), hogy az app térerő nélkül is induljon. */

const PREFIX = 'edzesnaplo.cache.'

export function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function writeCache(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // tele a tárhely: a gyorsítótár nem kritikus
  }
}

/** Lekéri az adatot; ha nem sikerül (pl. nincs net), a legutóbbi mentett példányt adja. */
export async function withCache<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  try {
    const v = await fetcher()
    writeCache(key, v)
    return v
  } catch (e) {
    const cached = readCache<T>(key)
    if (cached != null) return cached
    throw e
  }
}
