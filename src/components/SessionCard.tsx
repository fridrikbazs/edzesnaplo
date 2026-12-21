import { Activity, Dumbbell, Footprints, Heart, MessageCircle, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fmtDateTime, fmtDuration, fmtKm, volume } from '../lib/format'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'

export function sessionStats(s: SessionFull, exerciseById: ReturnType<typeof useApp>['exerciseById']) {
  const allSets = s.session_exercises.flatMap((se) => se.sets)
  const vol = volume(allSets)
  const distance = s.session_exercises
    .filter((se) => exerciseById(se.exercise_id)?.tracking_type === 'distance_time')
    .flatMap((se) => se.sets)
    .reduce((sum, x) => sum + (Number(x.distance_m) || 0), 0)
  const dur = s.finished_at ? (Date.parse(s.finished_at) - Date.parse(s.started_at)) / 1000 : null
  return { vol, distance, dur, setCount: allSets.filter((x) => x.done).length }
}

export interface CardSocial { likes: string[]; comments: number }

export default function SessionCard({ s, social, onLike, pending }: {
  s: SessionFull
  social?: CardSocial
  onLike?: (liked: boolean) => void
  /** még csak a telefonon van meg */
  pending?: boolean
}) {
  const { me, memberById, exerciseById } = useApp()
  const m = memberById(s.member_id)
  const st = sessionStats(s, exerciseById)
  const names = s.session_exercises.map((se) => exerciseById(se.exercise_id)?.name).filter(Boolean)
  const mine = s.member_id === me!.id
  const liked = social?.likes.includes(me!.id) ?? false
  const likers = social?.likes.map((id) => memberById(id)?.name).filter(Boolean) ?? []
  return (
    <div className="card p-0">
      <Link to={`/session/${s.id}`} className="block rounded-2xl p-4 pb-3 active:bg-white/5">
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: m?.color }} />
          <span className="font-medium text-zinc-200">{m?.name}</span>
          <span>· {fmtDateTime(s.started_at)}</span>
          {pending && <span className="ml-auto text-xs text-amber-300">feltöltésre vár</span>}
        </div>
        <div className="mt-1 text-lg font-semibold">{s.name}</div>
        <div className="mt-1 line-clamp-2 text-sm text-zinc-400">{names.join(', ')}</div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {st.dur != null && <span className="flex items-center gap-1"><Timer size={14} className="text-zinc-500" />{fmtDuration(st.dur)}</span>}
          {st.vol > 0 && <span className="flex items-center gap-1"><Dumbbell size={14} className="text-zinc-500" />{Math.round(st.vol).toLocaleString('hu-HU')} kg</span>}
          {st.distance > 0 && <span className="flex items-center gap-1"><Footprints size={14} className="text-zinc-500" />{fmtKm(st.distance)}</span>}
          {s.avg_hr ? <span className="flex items-center gap-1"><Activity size={14} className="text-pink-400" />{s.avg_hr} bpm</span> : null}
          {!(st.distance > 0 && st.vol === 0) && <span className="text-zinc-500">{st.setCount} sorozat</span>}
        </div>
      </Link>
      {social && (
        <div className="flex items-center gap-1 border-t border-line px-2 py-1 text-sm">
          <button
            className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 ${liked ? 'text-accent' : 'text-zinc-400'} disabled:opacity-60`}
            disabled={mine || !onLike}
            onClick={() => onLike?.(!liked)}
            aria-label={liked ? 'Lájk visszavonása' : 'Lájk'}
            aria-pressed={liked}
          >
            <Heart size={17} fill={liked ? 'currentColor' : 'none'} strokeWidth={1.75} />
            {social.likes.length > 0 && <span>{social.likes.length}</span>}
          </button>
          <Link to={`/session/${s.id}#comments`} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-zinc-400" aria-label="Kommentek">
            <MessageCircle size={17} strokeWidth={1.75} />
            {social.comments > 0 && <span>{social.comments}</span>}
          </Link>
          {likers.length > 0 && <span className="ml-auto truncate pr-2 text-xs text-zinc-500">{likers.join(', ')}</span>}
        </div>
      )}
    </div>
  )
}
