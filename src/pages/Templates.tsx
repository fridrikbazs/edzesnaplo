import { Play, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchTemplates, type TemplateFull as T } from '../lib/api'
import { useStartWorkout } from '../lib/start'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'

/** Sablonok listája (a Tervek oldal egyik füle). */
export default function Templates() {
  const { me, memberById, exerciseById } = useApp()
  const nav = useNavigate()
  const [list, setList] = useState<T[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const startWorkout = useStartWorkout()

  useEffect(() => {
    fetchTemplates().then(setList).catch((e) => setErr(e.message))
  }, [])

  async function create() {
    setBusy(true)
    try {
      const t = must(await db().from('templates').insert({ member_id: me!.id, name: 'Új sablon' }).select('id').single())
      nav(`/templates/${t.id}`)
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }

  async function start(t: T) {
    setBusy(true)
    await startWorkout({ template: t })
    setBusy(false)
  }

  const mine = list?.filter((t) => t.member_id === me!.id) ?? []
  const others = list?.filter((t) => t.member_id !== me!.id) ?? []

  const card = (t: T) => (
    <div key={t.id} className="card space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-semibold">{t.name}</div>
          {t.member_id !== me!.id && <div className="text-xs text-zinc-500">{memberById(t.member_id)?.name} sablonja</div>}
        </div>
        <Link to={`/templates/${t.id}`} className="btn-ghost px-2 text-sm">{t.member_id === me!.id ? 'Szerkesztés' : 'Megnézem'}</Link>
      </div>
      <p className="text-sm text-zinc-400">
        {[...t.template_exercises].sort((a, b) => a.position - b.position).map((te) => exerciseById(te.exercise_id)?.name).join(', ') || 'Üres sablon'}
      </p>
      <button className="btn w-full" disabled={busy || t.template_exercises.length === 0} onClick={() => start(t)}><Play size={18} strokeWidth={2} /> Edzés indítása</button>
    </div>
  )

  return (
    <>
      <div className="space-y-3 p-3">
        <button className="btn-secondary w-full" disabled={busy} onClick={create}><Plus size={18} /> Új sablon</button>
        {err && <p className="text-red-400">{err}</p>}
        {!list && !err && <p className="text-zinc-500">Betöltés…</p>}
        {list && (
          <>
            <h2 className="label">Saját sablonjaim</h2>
            {mine.length === 0 && <p className="text-zinc-500">Még nincs sablonod. Készíts egyet, pl. „Push nap”.</p>}
            {mine.map(card)}
            {others.length > 0 && <h2 className="label pt-2">A többiek sablonjai</h2>}
            {others.map(card)}
          </>
        )}
      </div>
    </>
  )
}
