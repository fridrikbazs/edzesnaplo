import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExerciseIcon, matches } from '../components/ExercisePicker'
import { GROUPS, groupOf, targetsOf } from '../lib/anatomy'
import { Plus } from 'lucide-react'
import { TRACKING_LABEL } from '../lib/format'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'
import type { TrackingType } from '../lib/types'

const MUSCLES = ['láb', 'hát', 'mell', 'váll', 'kar', 'has', 'kardió', 'egyéb']
const EQUIPMENT = ['rúd', 'kézisúlyzó', 'gép', 'kábel', 'saját testsúly', 'kettlebell', 'egyéb']

export default function Exercises() {
  const { exercises } = useApp()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const grouped = useMemo(() => {
    const f = exercises.filter((e) => matches(e, q))
    const m = new Map<string, typeof f>()
    for (const e of f) m.set(groupOf(e), [...(m.get(groupOf(e)) ?? []), e])
    const order = GROUPS.map((g) => g.id)
    return [...m.entries()].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99))
  }, [exercises, q])

  return (
    <>
      <div className="flex gap-2 p-3">
        <input className="min-w-0 flex-1" placeholder="Keresés (magyarul vagy angolul)…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-secondary px-3" onClick={() => setAdding(true)} aria-label="Új gyakorlat"><Plus size={18} /> Új</button>
      </div>
      {adding && <NewExercise onDone={() => setAdding(false)} />}
      <div className="space-y-4 px-3">
        {grouped.map(([muscle, list]) => (
          <section key={muscle}>
            <h2 className="label mb-1">{GROUPS.find((g) => g.id === muscle)?.label ?? muscle}</h2>
            <ul className="card divide-y divide-line p-0">
              {list.map((e) => (
                <li key={e.id}>
                  <Link to={`/exercises/${e.id}`} className="flex items-center gap-3 px-3 py-2.5 active:bg-white/5">
                    <ExerciseIcon hl={targetsOf(e)} />
                    <span className="min-w-0 flex-1">
                      <span className="block">{e.name}</span>
                      {e.name_en && <span className="block text-xs italic text-zinc-500">{e.name_en}</span>}
                    </span>
                    <span className="shrink-0 text-xs text-zinc-500">{e.equipment}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

function NewExercise({ onDone }: { onDone: () => void }) {
  const { me, reloadExercises } = useApp()
  const [name, setName] = useState('')
  const [nameEn, setNameEn] = useState('')
  const [muscle, setMuscle] = useState('láb')
  const [equipment, setEquipment] = useState('gép')
  const [tracking, setTracking] = useState<TrackingType>('weight_reps')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    try {
      must(await db().from('exercises').insert({
        name: name.trim(),
        name_en: nameEn.trim() || null,
        muscle,
        equipment,
        tracking_type: tracking,
        category: tracking === 'distance_time' || muscle === 'kardió' ? 'cardio' : 'strength',
        created_by: me!.id,
      }))
      await reloadExercises()
      onDone()
    } catch (e) {
      const msg = (e as Error).message
      setErr(msg.includes('duplicate') ? 'Ilyen nevű gyakorlat már van.' : msg)
      setBusy(false)
    }
  }

  return (
    <div className="card mx-3 mb-4 space-y-3">
      <h2 className="font-semibold">Új gyakorlat</h2>
      <input className="w-full" autoFocus placeholder="Név, pl. Ábrahám-gép" value={name} onChange={(e) => setName(e.target.value)} />
      <input className="w-full" placeholder="Angol név (nem kötelező)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1"><span className="label block">Izomcsoport</span>
          <select className="w-full" value={muscle} onChange={(e) => setMuscle(e.target.value)}>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
        <label className="space-y-1"><span className="label block">Eszköz</span>
          <select className="w-full" value={equipment} onChange={(e) => setEquipment(e.target.value)}>{EQUIPMENT.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
      </div>
      <label className="block space-y-1"><span className="label block">Mit rögzítünk</span>
        <select className="w-full" value={tracking} onChange={(e) => setTracking(e.target.value as TrackingType)}>
          {(Object.keys(TRACKING_LABEL) as TrackingType[]).map((t) => <option key={t} value={t}>{TRACKING_LABEL[t]}</option>)}
        </select>
      </label>
      {err && <p className="text-red-400">{err}</p>}
      <div className="flex gap-2">
        <button className="btn flex-1" disabled={busy || !name.trim()} onClick={save}>Mentés</button>
        <button className="btn-secondary" onClick={onDone}>Mégse</button>
      </div>
    </div>
  )
}
