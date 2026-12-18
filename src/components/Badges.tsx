import { CalendarDays, Dumbbell, Flame, Footprints, Moon, Sunrise, Weight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { memberBadges, weekStreak, type Badge } from '../lib/badges'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'

const ICON = { dumbbell: Dumbbell, flame: Flame, footprints: Footprints, weight: Weight, sunrise: Sunrise, moon: Moon, calendar: CalendarDays }

/** Sorozat és jelvények kártya (a Statisztikán), bármelyik tagra átváltható. */
export function BadgesCard({ sessions }: { sessions: SessionFull[] }) {
  const { me, members, exerciseById } = useApp()
  const [who, setWho] = useState(me!.id)
  const badges = useMemo(() => memberBadges(sessions, who, exerciseById), [sessions, who, exerciseById])
  const earned = badges.filter((b) => b.earned)
  const next = badges.filter((b) => !b.earned).sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0)).slice(0, 3)
  const streaks = members.map((m) => ({ m, n: weekStreak(sessions, m.id) })).sort((a, b) => b.n - a.n)

  return (
    <section className="card space-y-3 p-3">
      <h2 className="font-semibold">Sorozat és jelvények</h2>
      <div className="grid grid-cols-2 gap-2">
        {streaks.map(({ m, n }) => (
          <div key={m.id} className="flex items-center gap-2 rounded-xl bg-panel-2 px-3 py-2">
            <Flame size={18} className={n > 0 ? 'text-amber-400' : 'text-zinc-600'} />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{m.name}</div>
              <div className="text-xs text-zinc-400">{n} hét egymás után</div>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {members.map((m) => (
          <button key={m.id} className={`${who === m.id ? 'chip-on' : 'chip'} text-xs`} onClick={() => setWho(m.id)}>{m.name}</button>
        ))}
      </div>
      {earned.length === 0 && <p className="text-sm text-zinc-500">Még nincs jelvény. Az első edzés után jön az első!</p>}
      <div className="grid grid-cols-3 gap-2">
        {earned.map((b) => <BadgeTile key={b.id} b={b} />)}
      </div>
      {next.length > 0 && (
        <div className="space-y-2">
          <h3 className="label">Következők</h3>
          {next.map((b) => {
            const I = ICON[b.icon]
            return (
              <div key={b.id} className="flex items-center gap-3">
                <I size={18} className="shrink-0 text-zinc-500" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between text-sm"><span>{b.title}</span><span className="text-xs text-zinc-500">{b.progressText}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-white/5"><div className="h-1.5 rounded-full bg-accent/70" style={{ width: `${(b.progress ?? 0) * 100}%` }} /></div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function BadgeTile({ b }: { b: Badge }) {
  const I = ICON[b.icon]
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border border-accent/30 bg-accent/5 p-2 text-center" title={b.desc}>
      <I size={22} className="text-accent" strokeWidth={1.75} />
      <span className="text-[11px] font-medium leading-tight">{b.title}</span>
    </div>
  )
}
