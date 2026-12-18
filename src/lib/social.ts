import { useCallback, useEffect, useState } from 'react'
import { fetchSocial, setLike, type Social } from './api'
import { notify } from './push'
import type { CardSocial } from '../components/SessionCard'

/** Lájkok és kommentszámok egy edzéslistához, azonnali (optimista) lájkolással. */
export function useSocial(sessionIds: string[], memberId: string) {
  const [social, setSocial] = useState<Social | null>(null)
  const key = sessionIds.join(',')

  useEffect(() => {
    if (!key) return
    fetchSocial(key.split(',')).then(setSocial).catch(() => {})
  }, [key])

  const get = useCallback((id: string): CardSocial | undefined => social ? {
    likes: social.likes.filter((l) => l.session_id === id).map((l) => l.member_id),
    comments: social.comments.filter((c) => c.session_id === id).length,
  } : undefined, [social])

  /** owner: az edzés gazdája és neve, hogy értesítést kapjon a lájkról (eszközönként egyszer). */
  const toggle = useCallback(async (sessionId: string, liked: boolean, owner?: { member_id: string; name: string }, myName?: string) => {
    const apply = (on: boolean) => setSocial((cur) => cur && {
      ...cur,
      likes: on
        ? [...cur.likes, { session_id: sessionId, member_id: memberId, created_at: new Date().toISOString() }]
        : cur.likes.filter((l) => !(l.session_id === sessionId && l.member_id === memberId)),
    })
    apply(liked)
    navigator.vibrate?.(10)
    try {
      await setLike(sessionId, memberId, liked)
      if (liked && owner && owner.member_id !== memberId && myName && !wasNotified(sessionId)) {
        markNotified(sessionId)
        void notify([owner.member_id], `${myName} lájkolta az edzésed`, owner.name, `/#/session/${sessionId}`, 'social')
      }
    } catch {
      apply(!liked)
    }
  }, [memberId])

  return { get, toggle }
}

const LIKED_KEY = 'edzesnaplo.likeNotified'
const notified = (): string[] => { try { return JSON.parse(localStorage.getItem(LIKED_KEY) ?? '[]') } catch { return [] } }
const wasNotified = (id: string) => notified().includes(id)
const markNotified = (id: string) => localStorage.setItem(LIKED_KEY, JSON.stringify([...notified().slice(-200), id]))
