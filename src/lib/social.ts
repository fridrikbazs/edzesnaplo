import { useCallback, useEffect, useState } from 'react'
import { fetchSocial, setLike, type Social } from './api'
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

  const toggle = useCallback(async (sessionId: string, liked: boolean) => {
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
    } catch {
      apply(!liked)
    }
  }, [memberId])

  return { get, toggle }
}
