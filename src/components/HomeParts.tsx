import { Check, ChevronRight, Heart, MessageCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { plannedCount, weekStartOf, type BeerData } from '../lib/beer'
import { fmtKm } from '../lib/format'
import { todayWeekday, WEEKDAYS, WEEKDAYS_SHORT } from '../lib/planner'
import { useApp } from '../lib/store'
import type { Member, SessionFull } from '../lib/types'
import { sessionStats, type CardSocial } from './SessionCard'

/** Névkezdőbetűs kör a tag színével. */
export function Avatar({ m, size = 40 }: { m: Member | undefined; size?: number }) {
  const color = m?.color ?? '#71717a'
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-bold" aria-hidden
      style={{ width: size, height: size, background: `${color}2e`, color, fontSize: size * 0.38 }}>{(m?.name ?? '?')[0].toUpperCase()}</span>
  )
}

export function SectionTitle({ children, to, more = 'Összes' }: { children: ReactNode; to?: string; more?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between px-1">
      <h2 className="text-[17px] font-bold">{children}</h2>
      {to && <Link to={to} className="-my-2 py-2 pl-4 text-sm text-zinc-400">{more}</Link>}
    </div>
  )
}

/** A hét hét napja: pipa = volt edzés, karika = tervezett nap. plannedOn: 1 = hétfő … 7 = vasárnap. */
export function WeekStrip({ doneOn, plannedOn }: { doneOn: Set<number>; plannedOn: Set<number> }) {
  const today = todayWeekday()
  return (
    <ol className="grid grid-cols-7">
      {WEEKDAYS_SHORT.map((label, i) => {
        const wd = i + 1
        const done = doneOn.has(wd), planned = plannedOn.has(wd), now = wd === today
        const missed = planned && !done && wd < today
        return (
          <li key={wd} className="flex flex-col items-center gap-1.5" aria-label={`${WEEKDAYS[i]}: ${done ? 'volt edzés' : missed ? 'kimaradt' : planned ? 'tervezett edzés' : 'nincs edzés'}`}>
            <span className={`text-[11px] font-medium ${now ? 'text-zinc-100' : 'text-zinc-500'}`}>{label}</span>
            <span className={`grid h-8 w-8 place-items-center rounded-full ${done ? 'bg-accent text-black' : planned ? `border-2 ${now ? 'border-accent' : missed ? 'border-dashed border-zinc-700' : 'border-zinc-600'}` : ''}`}>
              {done ? <Check size={17} strokeWidth={3} />
                : now ? <span className="h-2 w-2 rounded-full bg-accent" />
                  : !planned && <span className="h-1 w-1 rounded-full bg-zinc-700" />}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** Melyik napokra esik edzés ezen a héten a terv szerint (a terv létrehozása előtti napok nem számítanak). */
export function plannedDays(plan: BeerData['plans'][number] | null | undefined): Set<number> {
  const ws = weekStartOf()
  return new Set([1, 2, 3, 4, 5, 6, 7].filter((wd) => plannedCount(plan, ws, wd) > plannedCount(plan, ws, wd - 1)))
}

function dayAgo(iso: string) {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const d = Math.round((start(new Date()) - start(new Date(iso))) / 864e5)
  if (d <= 0) return 'ma'
  if (d === 1) return 'tegnap'
  if (d < 7) return new Date(iso).toLocaleDateString('hu-HU', { weekday: 'long' })
  return new Date(iso).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })
}

const fmtMins = (sec: number) => {
  const m = Math.round(sec / 60)
  return m < 60 ? `${m} perc` : `${Math.floor(m / 60)} ó ${m % 60} p`
}

/** Egy edzés egy sorban; a részletek koppintásra nyílnak. own: a saját listában a név felesleges. */
export function SessionRow({ s, social, onLike, pending, own }: { s: SessionFull; social?: CardSocial; onLike?: (liked: boolean) => void; pending?: boolean; own?: boolean }) {
  const { me, memberById, exerciseById } = useApp()
  const m = memberById(s.member_id)
  const st = sessionStats(s, exerciseById)
  const liked = social?.likes.includes(me!.id) ?? false
  const likes = social?.likes.length ?? 0
  const facts = [
    dayAgo(s.started_at),
    st.distance > 0 && fmtKm(st.distance),
    st.vol > 0 && `${Math.round(st.vol).toLocaleString('hu-HU')} kg`,
    !(st.distance > 0) && !(st.vol > 0) && `${st.setCount} sorozat`,
    st.dur != null && fmtMins(st.dur),
  ].filter(Boolean).join(' · ')
  const count = 'flex items-center gap-1 text-sm'
  return (
    <li className="flex items-center">
      <Link to={`/session/${s.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 active:bg-white/5">
        {!own && <Avatar m={m} />}
        <span className={`min-w-0 flex-1 leading-snug ${own ? 'pl-1' : ''}`}>
          <span className="block truncate text-sm">{own ? <b className="font-semibold">{s.name}</b> : <><b className="font-semibold">{m?.name}</b> · {s.name}</>}</span>
          <span className="block truncate text-[13px] text-zinc-400">{facts}</span>
          {pending && <span className="block text-xs text-amber-300">feltöltésre vár</span>}
        </span>
        {(social?.comments ?? 0) > 0 && <span className={`${count} text-zinc-500`} aria-label={`${social!.comments} komment`}><MessageCircle size={16} strokeWidth={1.75} />{social!.comments}</span>}
        {own && likes > 0 && <span className={`${count} text-zinc-500`} aria-label={`${likes} lájk`}><Heart size={16} strokeWidth={1.75} />{likes}</span>}
        {own && <ChevronRight size={17} className="shrink-0 text-zinc-600" />}
      </Link>
      {!own && social && onLike && (
        <button className={`mr-1 flex h-11 min-w-11 items-center justify-center gap-1 px-2 text-sm ${liked ? 'text-accent' : 'text-zinc-500'}`}
          onClick={() => onLike(!liked)} aria-label={liked ? 'Lájk visszavonása' : 'Lájk'} aria-pressed={liked}>
          <Heart size={19} fill={liked ? 'currentColor' : 'none'} strokeWidth={1.75} />{likes > 0 && likes}
        </button>
      )}
    </li>
  )
}
