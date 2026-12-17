import { Dumbbell, Footprints, Timer } from 'lucide-react'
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

export default function SessionCard({ s }: { s: SessionFull }) {
  const { memberById, exerciseById } = useApp()
  const m = memberById(s.member_id)
  const st = sessionStats(s, exerciseById)
  const names = s.session_exercises.map((se) => exerciseById(se.exercise_id)?.name).filter(Boolean)
  return (
    <Link to={`/session/${s.id}`} className="card block active:bg-white/5">
      <div className="flex items-center gap-2 text-sm text-zinc-400">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: m?.color }} />
        <span className="font-medium text-zinc-200">{m?.name}</span>
        <span>· {fmtDateTime(s.started_at)}</span>
      </div>
      <div className="mt-1 text-lg font-semibold">{s.name}</div>
      <div className="mt-1 line-clamp-2 text-sm text-zinc-400">{names.join(', ')}</div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {st.dur != null && <span className="flex items-center gap-1"><Timer size={14} className="text-zinc-500" />{fmtDuration(st.dur)}</span>}
        {st.vol > 0 && <span className="flex items-center gap-1"><Dumbbell size={14} className="text-zinc-500" />{Math.round(st.vol).toLocaleString('hu-HU')} kg</span>}
        {st.distance > 0 && <span className="flex items-center gap-1"><Footprints size={14} className="text-zinc-500" />{fmtKm(st.distance)}</span>}
        <span className="text-zinc-500">{st.setCount} sorozat</span>
      </div>
    </Link>
  )
}
