import { BatteryCharging } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { deloadActive, deloadAdvice, dismissDeload, startDeload, stopDeload } from '../lib/deload'
import { idbGet } from '../lib/idb'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'

/** Deload javaslat / futó deload hét kártya. Sessions nélkül a Statisztika tárolt adatából dolgozik. */
export function DeloadCard({ sessions }: { sessions?: SessionFull[] | null }) {
  const { me, exerciseById } = useApp()
  const [cached, setCached] = useState<SessionFull[] | null>(null)
  const [tick, force] = useState(0)
  useEffect(() => {
    if (sessions) return
    idbGet<SessionFull[]>('stats.sessions').then((c) => c && setCached(c)).catch(() => {})
  }, [sessions])
  const list = sessions ?? cached
  const active = deloadActive()
  const advice = useMemo(() => (list && !active ? deloadAdvice(list, me!.id, exerciseById) : null), [list, me, exerciseById, active, tick])

  if (active) {
    return (
      <section className="card flex items-start gap-3 border-sky-400/30 p-3">
        <BatteryCharging size={20} className="mt-0.5 shrink-0 text-sky-300" />
        <div className="flex-1 space-y-1">
          <h2 className="font-semibold">Deload hét fut</h2>
          <p className="text-xs text-zinc-400">Edzés közben a súlyok kb. 10%-kal lejjebb kerülnek, és kevesebb sorozatot ajánlunk. Jövő héten jöhet újra a teljes gőz.</p>
          <button className="chip text-xs" onClick={() => { stopDeload(); force((x) => x + 1) }}>Befejezem korábban</button>
        </div>
      </section>
    )
  }
  if (!advice) return null
  const names = advice.stalled.slice(0, 3).map((x) => x.ex.name)
  return (
    <section className="card flex items-start gap-3 border-sky-400/30 p-3">
      <BatteryCharging size={20} className="mt-0.5 shrink-0 text-sky-300" />
      <div className="flex-1 space-y-1.5">
        <h2 className="font-semibold">Ideje egy deload hétnek?</h2>
        <p className="text-xs text-zinc-400">
          3 hete nem nő az erőd itt: {names.join(', ')}{advice.stalled.length > 3 ? ` és még ${advice.stalled.length - 3}` : ''}.
          Egy könnyebb hét (kb. 10%-kal kisebb súly, kevesebb sorozat) után általában újra jön a fejlődés.
        </p>
        <div className="flex gap-1.5">
          <button className="chip-on text-xs" onClick={() => { startDeload(); force((x) => x + 1) }}>Indítsuk ezen a héten</button>
          <button className="chip text-xs" onClick={() => { dismissDeload(); force((x) => x + 1) }}>Most nem</button>
        </div>
      </div>
    </section>
  )
}
