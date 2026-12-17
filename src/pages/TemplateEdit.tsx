import { ArrowLeftRight, ChevronDown, ChevronUp, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import ExercisePicker from '../components/ExercisePicker'
import Header from '../components/Header'
import SubstituteSheet from '../components/SubstituteSheet'
import { parseNum } from '../lib/format'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'
import type { Exercise, Template, TemplateExercise } from '../lib/types'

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

  useEffect(() => {
    ;(async () => {
      try {
        const tpl = must(await db().from('templates').select('*').eq('id', id!).single()) as Template
        setT(tpl)
        setName(tpl.name)
        setItems(must(await db().from('template_exercises').select('*').eq('template_id', id!).order('position')) as TemplateExercise[])
      } catch (e) { setErr((e as Error).message) }
    })()
  }, [id])

  if (err) return <p className="p-6 text-red-400">{err}</p>
  if (!t) return <p className="p-6 text-zinc-500">Betöltés…</p>
  const own = t.member_id === me!.id

  async function run(fn: () => Promise<void>) {
    try { await fn() } catch (e) { setErr((e as Error).message) }
  }

  const saveName = () => run(async () => {
    const n = name.trim() || 'Névtelen sablon'
    must(await db().from('templates').update({ name: n }).eq('id', t!.id))
  })

  const add = (ex: Exercise) => run(async () => {
    const replace = picking?.replace
    setPicking(null)
    if (replace) return patch(replace, { exercise_id: ex.id })
    const row = must(await db().from('template_exercises').insert({
      template_id: t!.id, exercise_id: ex.id, position: items.length, target_sets: 3,
      target_reps: ex.tracking_type === 'weight_reps' || ex.tracking_type === 'reps' ? 10 : null,
    }).select('*').single()) as TemplateExercise
    setItems([...items, row])
  })

  const patch = (te: TemplateExercise, p: Partial<TemplateExercise>) => run(async () => {
    must(await db().from('template_exercises').update(p).eq('id', te.id))
    setItems((cur) => cur.map((x) => (x.id === te.id ? { ...x, ...p } : x)))
  })

  const remove = (te: TemplateExercise) => run(async () => {
    must(await db().from('template_exercises').delete().eq('id', te.id))
    setItems((cur) => cur.filter((x) => x.id !== te.id))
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
  })

  const copy = () => run(async () => {
    const nt = must(await db().from('templates').insert({ member_id: me!.id, name: `${t!.name} (másolat)` }).select('id').single())
    if (items.length)
      must(await db().from('template_exercises').insert(items.map(({ exercise_id, position, target_sets, target_reps, target_weight_kg }) => ({
        template_id: nt.id, exercise_id, position, target_sets, target_reps, target_weight_kg,
      }))))
    nav(`/templates/${nt.id}`, { replace: true })
  })

  const removeTemplate = () => run(async () => {
    if (!confirm('Törlöd a sablont? A vele végzett edzések megmaradnak.')) return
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

        {items.map((te, i) => {
          const ex = exerciseById(te.exercise_id)
          const reps = ex?.tracking_type === 'weight_reps' || ex?.tracking_type === 'reps'
          return (
            <div key={te.id} className="card space-y-2 p-3">
              <div className="flex items-center gap-2">
                <span className="flex-1 font-semibold">{i + 1}. {ex?.name}</span>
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
          )
        })}

        {own ? (
          <>
            <button className="btn-secondary w-full" onClick={() => setPicking({})}>+ Gyakorlat hozzáadása</button>
            <button className="btn-danger w-full" onClick={removeTemplate}>Sablon törlése</button>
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
