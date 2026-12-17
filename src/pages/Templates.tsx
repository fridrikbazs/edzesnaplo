import { Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import { fetchActiveSession, startSession } from '../lib/api'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'
import type { Template, TemplateExercise } from '../lib/types'

type T = Template & { template_exercises: TemplateExercise[] }

export default function Templates() {
  const { me, memberById, exerciseById } = useApp()
  const nav = useNavigate()
  const [list, setList] = useState<T[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    db().from('templates').select('*, template_exercises(*)').order('name')
      .then((r) => setList(must(r) as T[]))
      .then(undefined, (e) => setErr(e.message))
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
    try {
      const active = await fetchActiveSession(me!.id)
      if (active && !confirm(`Van egy befejezetlen edzésed (${active.name}). Mégis újat indítasz?`)) {
        nav(`/workout/${active.id}`)
        return
      }
      const id = await startSession(me!.id, { template: t })
      nav(`/workout/${id}`)
    } catch (e) { setErr((e as Error).message); setBusy(false) }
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
      <Header title="Sablonok" right={<button className="btn px-3 py-2" disabled={busy} onClick={create}>+ Új</button>} />
      <div className="space-y-3 p-3">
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
