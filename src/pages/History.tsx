import { CalendarPlus, History as HistoryIcon } from 'lucide-react'
import { PageHead } from '../components/PageHead'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import RetroSheet from '../components/RetroSheet'
import SessionCard from '../components/SessionCard'
import { fetchFinishedSessions } from '../lib/api'
import { useSocial } from '../lib/social'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'

export default function History() {
  const { members, me } = useApp()
  const [params] = useSearchParams()
  const [who, setWho] = useState<string | null>(params.get('who') === 'all' ? null : me!.id)
  const [limit, setLimit] = useState(30)
  const [list, setList] = useState<SessionFull[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [retro, setRetro] = useState(false)

  const { get, toggle } = useSocial((list ?? []).map((s) => s.id), me!.id)

  useEffect(() => {
    setList(null)
    fetchFinishedSessions({ memberId: who ?? undefined, limit }).then(setList).catch((e) => setErr(e.message))
  }, [who, limit])

  return (
    <>
      <PageHead icon={HistoryIcon} title="Előzmények" eyebrow="Napló"
        right={<button className="btn-secondary px-3 py-2 text-sm" onClick={() => setRetro(true)}><CalendarPlus size={16} /> Utólagos</button>}
      />
      <div className="flex gap-2 overflow-x-auto p-3">
        <button className={who === null ? 'chip-on' : 'chip'} onClick={() => setWho(null)}>Mindenki</button>
        {members.map((m) => (
          <button key={m.id} className={who === m.id ? 'chip-on' : 'chip'} onClick={() => setWho(m.id)}>{m.name}</button>
        ))}
      </div>
      <div className="space-y-2 px-3">
        {err && <p className="text-red-400">{err}</p>}
        {!list && !err && <p className="text-zinc-500">Betöltés…</p>}
        {list?.length === 0 && <p className="text-zinc-500">Nincs még edzés.</p>}
        {list?.map((s) => <SessionCard key={s.id} s={s} social={get(s.id)} onLike={(liked) => toggle(s.id, liked, s, me!.name)} />)}
        {list && list.length >= limit && (
          <button className="btn-secondary w-full" onClick={() => setLimit(limit + 30)}>Továbbiak</button>
        )}
      </div>
      {retro && <RetroSheet onClose={() => setRetro(false)} />}
    </>
  )
}
