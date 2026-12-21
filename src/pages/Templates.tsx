import { CopyPlus, Play, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Stars } from '../components/ReviewCard'
import { fetchFinishedSessions, fetchTemplates, type TemplateFull as T } from '../lib/api'
import { reviewTemplate } from '../lib/review'
import type { SessionFull } from '../lib/types'
import { useStartWorkout } from '../lib/start'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'

const SHOWN_KEY = 'edzesnaplo.templateMembers'

/** Sablonok listája (a Tervek oldal egyik füle). */
export default function Templates() {
  const { me, memberById, exerciseById } = useApp()
  const nav = useNavigate()
  const [list, setList] = useState<T[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const startWorkout = useStartWorkout()
  const { members } = useApp()
  // kiknek a sablonjait mutassuk (a telefonon megjegyezzük)
  const [shown, setShown] = useState<string[] | null>(() => {
    try { return JSON.parse(localStorage.getItem(SHOWN_KEY) ?? 'null') } catch { return null }
  })
  const isShown = (id: string) => shown == null || shown.includes(id)
  function toggleShown(id: string) {
    const all = members.filter((m) => m.id !== me!.id).map((m) => m.id)
    const cur = shown ?? all
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
    setShown(next)
    localStorage.setItem(SHOWN_KEY, JSON.stringify(next))
  }

  async function adopt(t: T) {
    setBusy(true)
    try {
      const nt = must(await db().from('templates').insert({ member_id: me!.id, name: t.name, notes: t.notes }).select('id').single())
      if (t.template_exercises.length)
        must(await db().from('template_exercises').insert(t.template_exercises.map(({ exercise_id, position, target_sets, target_reps, target_weight_kg, superset_group }) => ({
          ...(t.template_exercises.some((x) => x.superset_group != null) ? { superset_group: superset_group ?? null } : {}),
          template_id: nt.id, exercise_id, position, target_sets, target_reps, target_weight_kg,
        }))))
      setList(await fetchTemplates())
      setInfo(`„${t.name}” bekerült a saját sablonjaid közé.`)
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  const [info, setInfo] = useState<string | null>(null)

  const [sessions, setSessions] = useState<SessionFull[]>([])

  useEffect(() => {
    fetchTemplates().then(async (l) => {
      // korábban automatikusan mentett üres saját sablonok eltakarítása (ha nincsenek heti tervben)
      const empty = l.filter((t) => t.member_id === me!.id && t.template_exercises.length === 0 && Date.now() - Date.parse(t.created_at) > 10 * 60e3)
      if (empty.length) {
        const used = await db().from('plan_days').select('template_id').in('template_id', empty.map((t) => t.id))
        if (!used.error) {
          const keep = new Set(used.data.map((r) => r.template_id))
          const drop = empty.filter((t) => !keep.has(t.id)).map((t) => t.id)
          if (drop.length && !(await db().from('templates').delete().in('id', drop)).error) l = l.filter((t) => !drop.includes(t.id))
        }
      }
      setList(l)
    }).catch((e) => setErr(e.message))
    fetchFinishedSessions({ memberId: me!.id, limit: 120 }).then(setSessions).catch(() => {})
  }, [me])

  const reviews = useMemo(() => new Map((list ?? []).map((t) => [t.id, reviewTemplate(t, exerciseById, t.member_id === me!.id ? sessions : [])])), [list, exerciseById, sessions, me])

  function create() {
    nav('/templates/new')
  }

  async function start(t: T) {
    setBusy(true)
    await startWorkout({ template: t })
    setBusy(false)
  }

  const mine = list?.filter((t) => t.member_id === me!.id) ?? []
  const others = list?.filter((t) => t.member_id !== me!.id && isShown(t.member_id)) ?? []
  const otherMembers = members.filter((m) => m.id !== me!.id && list?.some((t) => t.member_id === m.id))

  const card = (t: T) => (
    <div key={t.id} className="card space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold">{t.name}</div>
          {t.member_id !== me!.id && <div className="text-xs text-zinc-500">{memberById(t.member_id)?.name} sablonja</div>}
          {reviews.get(t.id) && <Link to={`/templates/${t.id}`} className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500"><Stars value={reviews.get(t.id)!.stars} size={12} /> {reviews.get(t.id)!.headline}</Link>}
        </div>
        <Link to={`/templates/${t.id}`} className="btn-ghost px-2 text-sm">{t.member_id === me!.id ? 'Szerkesztés' : 'Megnézem'}</Link>
      </div>
      <p className="text-sm text-zinc-400">
        {[...t.template_exercises].sort((a, b) => a.position - b.position).map((te) => exerciseById(te.exercise_id)?.name).join(', ') || 'Üres sablon'}
      </p>
      <div className="flex gap-2">
        <button className="btn flex-1" disabled={busy || t.template_exercises.length === 0} onClick={() => start(t)}><Play size={18} strokeWidth={2} /> Edzés indítása</button>
        {t.member_id !== me!.id && (
          <button className="btn-secondary px-3" disabled={busy} onClick={() => adopt(t)} aria-label={`${t.name} átvétele`}><CopyPlus size={18} /> Átveszem</button>
        )}
      </div>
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
            {otherMembers.length === 0 && (
              <>
                <h2 className="label pt-2">A többiek sablonjai</h2>
                <p className="text-sm text-zinc-500">A többiek még nem készítettek sablont. Amint valaki ment egyet, itt megjelenik, és át is veheted.</p>
              </>
            )}
            {otherMembers.length > 0 && (
              <>
                <h2 className="label pt-2">A többiek sablonjai</h2>
                <div className="flex flex-wrap gap-2">
                  {otherMembers.map((m) => (
                    <button key={m.id} className={isShown(m.id) ? 'chip-on' : 'chip'} aria-pressed={isShown(m.id)} onClick={() => toggleShown(m.id)}>
                      {isShown(m.id) ? '✓ ' : ''}{m.name}
                    </button>
                  ))}
                </div>
              </>
            )}
            {info && <p className="text-sm text-accent">{info}</p>}
            {others.map(card)}
          </>
        )}
      </div>
    </>
  )
}
