import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { readCache, withCache } from './cache'
import { checkGroupCode, db, getGroupCode, must, setGroupCode } from './supabase'
import type { Exercise, Member } from './types'

const MEMBER_KEY = 'edzesnaplo.memberId'

interface AppState {
  members: Member[]
  exercises: Exercise[]
  me: Member | null
  exerciseById: (id: string) => Exercise | undefined
  memberById: (id: string) => Member | undefined
  setMe: (id: string | null) => void
  reloadExercises: () => Promise<void>
  reloadMembers: () => Promise<void>
  logout: () => void
}

const Ctx = createContext<AppState | null>(null)

export function useApp(): AppState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp a Provideren kívül')
  return v
}

export function AppProvider({ children, onLogout }: { children: ReactNode; onLogout: () => void }) {
  // a legutóbbi példányból azonnal indulunk (térerő nélkül is), a háttérben frissítünk
  const [members, setMembers] = useState<Member[]>(() => readCache<Member[]>('members') ?? [])
  const [exercises, setExercises] = useState<Exercise[]>(() => readCache<Exercise[]>('exercises') ?? [])
  const [meId, setMeId] = useState<string | null>(() => localStorage.getItem(MEMBER_KEY))
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(() => Boolean(readCache('members') && readCache('exercises')))

  const reloadExercises = useCallback(async () => {
    setExercises(await withCache('exercises', async () => must<Exercise[]>(await db().from('exercises').select('*').order('name'))))
  }, [])

  const reloadMembers = useCallback(async () => {
    setMembers(await withCache('members', async () => must<Member[]>(await db().from('members').select('*').order('name'))))
  }, [])

  // ha közben megváltozott a csoportkód, a régi kóddal bent maradt telefont kiléptetjük
  useEffect(() => {
    const code = getGroupCode()
    if (!code) return
    checkGroupCode(code).then((ok) => {
      if (ok) return
      localStorage.removeItem(MEMBER_KEY)
      setGroupCode(null)
      onLogout()
    }).catch(() => { /* nincs net: maradunk */ })
  }, [onLogout])

  useEffect(() => {
    ;(async () => {
      try {
        await reloadMembers()
        await reloadExercises()
        setLoaded(true)
      } catch (e) {
        if (!readCache('members')) setError((e as Error).message)
      }
    })()
  }, [reloadExercises, reloadMembers])

  const value = useMemo<AppState>(() => {
    const exMap = new Map(exercises.map((e) => [e.id, e]))
    const memMap = new Map(members.map((m) => [m.id, m]))
    return {
      members,
      exercises,
      me: (meId && memMap.get(meId)) || null,
      exerciseById: (id) => exMap.get(id),
      memberById: (id) => memMap.get(id),
      setMe: (id) => {
        if (id) localStorage.setItem(MEMBER_KEY, id)
        else localStorage.removeItem(MEMBER_KEY)
        setMeId(id)
      },
      reloadExercises,
      reloadMembers,
      logout: () => {
        localStorage.removeItem(MEMBER_KEY)
        setGroupCode(null)
        onLogout()
      },
    }
  }, [members, exercises, meId, reloadExercises, reloadMembers, onLogout])

  if (error)
    return (
      <div className="p-6 space-y-4">
        <p className="text-red-400">Nem sikerült betölteni az adatokat: {error}</p>
        <button className="btn" onClick={() => location.reload()}>Újra</button>
        {getGroupCode() && (
          <button className="btn-ghost" onClick={value.logout}>Kilépés</button>
        )}
      </div>
    )
  if (!loaded) return <div className="p-6 text-zinc-400">Betöltés…</div>
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
