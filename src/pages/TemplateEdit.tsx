import { confirmDialog } from '../components/Dialogs'
import { goBack } from '../components/Header'
import { ArrowLeftRight, ChevronDown, ChevronUp, Link2, Unlink, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import ExercisePicker from '../components/ExercisePicker'
import Header from '../components/Header'
import ReviewCard from '../components/ReviewCard'
import SubstituteSheet from '../components/SubstituteSheet'
import { ExerciseName } from '../components/TipsCard'
import { fetchFinishedSessions } from '../lib/api'
import { parseNum } from '../lib/format'
import { reviewTemplate } from '../lib/review'
import { blockLabel, blocks, linked, normalize, toggleLink } from '../lib/superset'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'
import type { Exercise, SessionFull, Template, TemplateExercise } from '../lib/types'

export default function TemplateEdit() {
  const { id } = useParams()
  const { me, exerciseById, memberById } = useApp()
  const nav = useNavigate()
  const [t, setT] = useState<Template | null>(null)
  const [items, setItems] = useState<TemplateExercise[]>([])
  const [name, setName] = useState('')
  const [picking, setPicking] = useState<null | { replace?: TemplateExercise }>(null)
  const [swapping, setSwapping] = useState<TemplateExercise | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [sessions, setSessions] = useState<SessionFull[]>([])
  const isNew = id === 'new'

  useEffect(() => {
    if (isNew) {
      // új sablon: csak az első gyakorlat hozzáadásakor mentjük, így üres sablon nem marad
      setT({ id: '', member_id: me!.id, name: 'Új sablon', notes: null, created_at: '' })
      setName('Új sablon')
      setItems([])
      return
    }
    ;(async () => {
      try {
        const tpl = must(await db().from('templates').select('*').eq('id', id!).single()) as Template
        setT(tpl)
        setName(tpl.name)
        setItems(must(await db().from('template_exercises').select('*').eq('template_id', id!).order('position')) as TemplateExercise[])
      } catch (e) { setErr((e as Error).message) }
    })()
  }, [id, isNew, me])

  useEffect(() => {
    fetchFinishedSessions({ memberId: me!.id, limit: 120 }).then(setSessions).catch(() => {})
  }, [me])

  // kilépéskor a kiürített saját sablont eldobjuk (ha nincs benne egy heti tervben sem)
  const live = useRef({ t, items })
  live.current = { t, items }
  useEffect(() => () => {
    const { t: cur, items: its } = live.current
    if (!cur?.id || cur.member_id !== me!.id || its.length) return
    void (async () => {
      const used = await db().from('plan_days').select('id').eq('template_id', cur.id).limit(1)
      if (!used.error && used.data.length === 0) await db().from('templates').delete().eq('id', cur.id)
    })()
  }, [id, me])

  const review = useMemo(() => (t ? reviewTemplate({ id: t.id, template_exercises: items }, exerciseById, t.member_id === me!.id ? sessions : []) : null), [t, items, exerciseById, sessions, me])

  if (err) return <p className="p-6 text-red-400">{err}</p>
  if (!t) return <p className="p-6 text-zinc-500">Betöltés…</p>
  const own = t.member_id === me!.id

  async function run(fn: () => Promise<void>) {
    try { await fn() } catch (e) { setErr((e as Error).message) }
  }

  const saveName = () => run(async () => {
    const n = name.trim() || 'Névtelen sablon'
    if (!t!.id) return
    must(await db().from('templates').update({ name: n }).eq('id', t!.id))
  })

  const add = (ex: Exercise) => run(async () => {
    const replace = picking?.replace
    setPicking(null)
    if (replace) return patch(replace, { exercise_id: ex.id })
    let tid = t!.id
    if (!tid) {
      const nt = must(await db().from('templates').insert({ member_id: me!.id, name: name.trim() || 'Új sablon' }).select('*').single()) as Template
      tid = nt.id
      setT(nt)
    }
    const row = must(await db().from('template_exercises').insert({
      template_id: tid, exercise_id: ex.id, position: items.length, target_sets: 3,
      target_reps: ex.tracking_type === 'weight_reps' || ex.tracking_type === 'reps' ? 10 : null,
    }).select('*').single()) as TemplateExercise
    setItems([...items, row])
    if (!t!.id) nav(`/templates/${tid}`, { replace: true })
  })

  const patch = (te: TemplateExercise, p: Partial<TemplateExercise>) => run(async () => {
    must(await db().from('template_exercises').update(p).eq('id', te.id))
    setItems((cur) => cur.map((x) => (x.id === te.id ? { ...x, ...p } : x)))
  })

  /** Szuperszett-csoportok mentése (csak a megváltozott sorok). */
  async function saveGroups(list: TemplateExercise[], groups: (number | null)[]) {
    const next = list.map((x, k) => ({ ...x, superset_group: groups[k] ?? null }))
    setItems(next)
    for (const x of next) {
      if ((list.find((y) => y.id === x.id)?.superset_group ?? null) === x.superset_group) continue
      const { error } = await db().from('template_exercises').update({ superset_group: x.superset_group }).eq('id', x.id)
      if (error) throw new Error(/superset_group|column|schema cache/i.test(error.message) ? 'A szuperszetthez futtasd le a 012_superset.sql-t a Supabase-ben.' : error.message)
    }
  }

  const toggleGroup = (i: number) => run(() => saveGroups(items, toggleLink(items.map((x) => x.superset_group), i)))

  const remove = (te: TemplateExercise) => run(async () => {
    must(await db().from('template_exercises').delete().eq('id', te.id))
    const rest = items.filter((x) => x.id !== te.id)
    setItems(rest)
    if (rest.some((x) => x.superset_group != null)) await saveGroups(rest, normalize(rest.map((x) => x.superset_group)))
  })

  const move = (i: number, dir: -1 | 1) => run(async () => {
    const j = i + dir
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    const renumbered = next.map((x, k) => ({ ...x, position: k }))
    setItems(renumbered)
    for (const x of [renumbered[i], renumbered[j]])
      must(await db().from('template_exercises').update({ position: x.position }).eq('id', x.id))
    if (renumbered.some((x) => x.superset_group != null)) await saveGroups(renumbered, normalize(renumbered.map((x) => x.superset_group)))
  })

  const copy = () => run(async () => {
    const nt = must(await db().from('templates').insert({ member_id: me!.id, name: `${t!.name} (másolat)` }).select('id').single())
    if (items.length)
      must(await db().from('template_exercises').insert(items.map(({ exercise_id, position, target_sets, target_reps, target_weight_kg, superset_group }) => ({
        template_id: nt.id, exercise_id, position, target_sets, target_reps, target_weight_kg,
        ...(items.some((x) => x.superset_group != null) ? { superset_group: superset_group ?? null } : {}),
      }))))
    nav(`/templates/${nt.id}`, { replace: true })
  })

  const removeTemplate = () => run(async () => {
    if (!t!.id) return goBack(nav)
    if (!(await confirmDialog('Törlöd a sablont?', { body: 'A vele végzett edzések megmaradnak.', ok: 'Törlés', danger: true }))) return
    must(await db().from('templates').delete().eq('id', t!.id))
    nav('/templates', { replace: true })
  })

  return (
    <>
      <Header back title={own ? 'Sablon szerkesztése' : `${memberById(t.member_id)?.name} sablonja`} />
      <div className="space-y-3 p-3">
        {own ? (
          <input className="w-full text-lg font-semibold" value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} />
        ) : (
          <h2 className="text-lg font-semibold">{t.name}</h2>
        )}

        {isNew && items.length === 0 && (
          <p className="text-sm text-zinc-500">Adj hozzá gyakorlatokat. A sablon az első gyakorlattal mentődik; ha üresen kilépsz, nem marad meg.</p>
        )}

        {items.map((te, i) => {
          const ex = exerciseById(te.exercise_id)
          const reps = ex?.tracking_type === 'weight_reps' || ex?.tracking_type === 'reps'
          const g = items.map((x) => x.superset_group)
          const block = blocks(g).find((b) => i >= b.start && i < b.start + b.len)!
          const inBlock = block.len > 1
          return (
            <div key={te.id}>
            {i > 0 && (own ? (
              <div className="flex justify-center py-1">
                <button className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] ${linked(g, i - 1) ? 'text-accent/80' : 'text-zinc-600'}`} onClick={() => toggleGroup(i - 1)}>
                  {linked(g, i - 1) ? <><Unlink size={12} /> szétválasztás</> : <><Link2 size={12} /> szuperszett</>}
                </button>
              </div>
            ) : <div className={linked(g, i - 1) ? 'flex justify-center py-0.5 text-accent/70' : 'h-3'}>{linked(g, i - 1) && <Link2 size={12} />}</div>)}
            <div className={`card space-y-2 p-3 ${inBlock ? 'border-accent/35 bg-accent/[0.04]' : ''}`}>
              {inBlock && i === block.start && <div className="flex items-center gap-1.5 text-xs font-semibold text-accent"><Link2 size={13} /> {blockLabel(block.len)} · pihenő a kör végén</div>}
              <div className="flex items-center gap-2">
                <span className="flex-1 font-semibold">{i + 1}. {ex ? <ExerciseName ex={ex} className="underline decoration-zinc-700 decoration-dotted underline-offset-4" /> : null}</span>
                {own && (
                  <>
                    <button className="icon-btn" onClick={() => setSwapping(te)} aria-label="Csere" title="Csere másik gyakorlatra"><ArrowLeftRight size={17} /></button>
                    <button className="icon-btn" onClick={() => move(i, -1)} aria-label="Fel"><ChevronUp size={18} /></button>
                    <button className="icon-btn" onClick={() => move(i, 1)} aria-label="Le"><ChevronDown size={18} /></button>
                    <button className="icon-btn" onClick={() => remove(te)} aria-label="Törlés"><X size={18} /></button>
                  </>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <Num label="Sorozat" value={te.target_sets} disabled={!own} onSave={(v) => patch(te, { target_sets: Math.max(1, Math.round(v ?? 1)) })} />
                {reps && <Num label="Ismétlés" value={te.target_reps} disabled={!own} onSave={(v) => patch(te, { target_reps: v == null ? null : Math.round(v) })} />}
                {ex?.tracking_type === 'weight_reps' && <Num label="Súly (kg)" value={te.target_weight_kg} disabled={!own} onSave={(v) => patch(te, { target_weight_kg: v })} />}
              </div>
            </div>
            </div>
          )
        })}

        {review && <ReviewCard review={review} title="A sablon értékelése" />}

        {own ? (
          <>
            <button className="btn-secondary w-full" onClick={() => setPicking({})}>+ Gyakorlat hozzáadása</button>
            <button className="btn-danger w-full" onClick={removeTemplate}>{t.id ? 'Sablon törlése' : 'Elvetés'}</button>
          </>
        ) : (
          <button className="btn-secondary w-full" onClick={copy}>Másolat a saját sablonjaim közé</button>
        )}
      </div>
      {swapping && exerciseById(swapping.exercise_id) && (
        <SubstituteSheet
          ex={exerciseById(swapping.exercise_id)!}
          onPick={(e) => { void patch(swapping, { exercise_id: e.id }); setSwapping(null) }}
          onSearch={() => { setPicking({ replace: swapping }); setSwapping(null) }}
          onClose={() => setSwapping(null)}
        />
      )}
      {picking && <ExercisePicker onPick={add} onClose={() => setPicking(null)} />}
    </>
  )
}

function Num({ label, value, disabled, onSave }: { label: string; value: number | null; disabled?: boolean; onSave: (v: number | null) => void }) {
  const [v, setV] = useState(value == null ? '' : String(Number(value)))
  return (
    <label className="space-y-1">
      <span className="label block">{label}</span>
      <input className="w-full text-center" inputMode="decimal" value={v} disabled={disabled}
        onChange={(e) => setV(e.target.value)} onBlur={() => onSave(parseNum(v))} />
    </label>
  )
}
