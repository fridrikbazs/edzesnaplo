import { confirmDialog } from '../components/Dialogs'
import { useNavigate } from 'react-router-dom'
import { fetchActiveSession } from './api'
import { useApp } from './store'
import { hasPendingFor } from './outbox'
import { getDraft, localActive, startLocalSession, type TemplateWithExercises } from './workout'
import type { Exercise, SessionFull } from './types'

const timeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))])

/** Folyamatban lévő edzés: előbb a telefonon, majd (ha van net) a szerveren. */
export async function findActive(memberId: string): Promise<{ id: string; name: string } | null> {
  const local = localActive(memberId)
  if (local) return local
  try {
    const remote = await timeout(fetchActiveSession(memberId), 2500)
    // a szerver még nem tudhatja, hogy helyben már befejeztük vagy elvetettük
    if (remote && (hasPendingFor(remote.id) || getDraft(remote.id)?.finished_at)) return null
    return remote
  } catch {
    return null
  }
}

/** Edzés indítása; ha van befejezetlen, előbb rákérdez. */
export function useStartWorkout() {
  const { me } = useApp()
  const nav = useNavigate()
  return async (opts: { template?: TemplateWithExercises; exercise?: Exercise; repeat?: SessionFull } = {}) => {
    const active = await findActive(me!.id)
    if (active && !(await confirmDialog(`Van egy befejezetlen edzésed (${active.name})`, { body: 'Mégis újat indítasz? A befejezetlen edzés megmarad, később folytathatod.', ok: 'Új edzés indítása', cancel: 'A befejezetlent folytatom' }))) {
      nav(`/workout/${active.id}`)
      return
    }
    const id = startLocalSession(me!.id, opts)
    nav(`/workout/${id}`)
  }
}
