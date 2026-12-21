import { confirmDialog, toast } from '../components/Dialogs'
import { Heart, Image as ImageIcon, Link2, Pencil, Play, Send, Share2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { canvasFile, drawShareCard, shareFile, shareStats } from '../lib/shareCard'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Header from '../components/Header'
import { RunMetricsCard, runsOf } from '../components/Running'
import { sessionStats } from '../components/SessionCard'
import { addComment, deleteComment, fetchComments, fetchSessionFull } from '../lib/api'
import { describeSet, e1rm, fmtDateTime, fmtDuration, fmtKg, fmtKm, pace } from '../lib/format'
import { RATING_LABEL } from '../lib/progression'
import { notify } from '../lib/push'
import { useSocial } from '../lib/social'
import { blockLabel, blocks } from '../lib/superset'
import { useApp } from '../lib/store'
import type { SessionComment, SessionFull } from '../lib/types'
import { discardLocal, getDraft, startEdit } from '../lib/workout'

export default function SessionDetail() {
  const { id } = useParams()
  const { me, memberById, exerciseById } = useApp()
  const nav = useNavigate()
  const [s, setS] = useState<SessionFull | null | undefined>(undefined)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    // a még fel nem töltött (offline befejezett) edzés a telefonról jön
    const local = getDraft(id!)
    // félbehagyott javítás: a szerveren lévő (már részben frissült) állapotot mutatjuk, a helyi piszkozat a javító képernyőé
    if (local && !local.editing) setS(local)
    else fetchSessionFull(id!).then(setS).catch((e) => setErr(e.message))
  }, [id])

  if (err) return <p className="p-6 text-red-400">{err}</p>
  if (s === undefined) return <p className="p-6 text-zinc-500">Betöltés…</p>
  if (s === null) return <p className="p-6 text-zinc-500">Ez az edzés nem létezik.</p>

  const m = memberById(s.member_id)
  const st = sessionStats(s, exerciseById)
  const mine = s.member_id === me!.id

  async function remove() {
    if (!(await confirmDialog('Törlöd ezt az edzést?', { body: 'Nem visszavonható.', ok: 'Törlés', danger: true }))) return
    discardLocal(s!.id)
    nav('/', { replace: true })
  }

  return (
    <>
      <Header back title={s.name} />
      <div className="space-y-3 p-3">
        <div className="card">
          <div className="flex items-center gap-2 text-sm text-zinc-400">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: m?.color }} />
            <span className="font-medium text-zinc-200">{m?.name}</span> · {fmtDateTime(s.started_at)}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Stat label="Időtartam" value={fmtDuration(st.dur)} />
            {st.vol === 0 && st.distance > 0 && st.dur != null
              ? <Stat label="Átlagtempó" value={avgPace(s, exerciseById)} />
              : <Stat label="Volumen" value={`${Math.round(st.vol).toLocaleString('hu-HU')} kg`} />}
            <Stat label={st.distance > 0 ? 'Táv' : 'Sorozat'} value={st.distance > 0 ? fmtKm(st.distance) : String(st.setCount)} />
          </div>
          {!s.finished_at && mine && <Link to={`/workout/${s.id}`} className="btn mt-3 w-full"><Play size={18} strokeWidth={2} /> Folytatás</Link>}
        </div>

        {s.finished_at && (() => {
          const run = runsOf([s], s.member_id, exerciseById)[0]
          return run ? <RunMetricsCard session={s} distanceM={run.distanceM} durationS={run.durationS} mine={mine} /> : null
        })()}

        {(() => {
          const g = s.session_exercises.map((x) => x.superset_group)
          const card = (se: (typeof s.session_exercises)[number]) => {
          const ex = exerciseById(se.exercise_id)
          if (!ex) return null
          const best = Math.max(0, ...se.sets.filter((x) => x.done && !x.is_warmup).map((x) => e1rm(x.weight_kg, x.reps) ?? 0))
          return (
            <section key={se.id} className="card">
              <div className="flex items-baseline justify-between gap-2">
                <Link to={`/exercises/${ex.id}`} className="font-semibold underline-offset-4 hover:underline">{ex.name}</Link>
                <span className="text-xs text-zinc-400">
                  {se.rating && <span className="mr-2 rounded-full border border-line-2 px-2 py-0.5">{RATING_LABEL[se.rating]}</span>}
                  {best > 0 && <>becsült 1RM {fmtKg(Math.round(best * 10) / 10)}</>}
                </span>
              </div>
              <ol className="mt-2 space-y-1 text-sm">
                {se.sets.map((x, i) => (
                  <li key={x.id} className="flex gap-3">
                    <span className={`w-6 ${x.is_warmup ? 'text-amber-400' : 'text-zinc-500'}`}>{x.is_warmup ? 'B' : i + 1}</span>
                    <span>{describeSet(ex, x)}</span>
                  </li>
                ))}
              </ol>
            </section>
          )
        }
          return blocks(g).map((b) => b.len === 1 ? card(s.session_exercises[b.start]) : (
            <div key={`b${b.start}`} className="space-y-2 rounded-3xl border border-accent/35 bg-accent/[0.04] p-1.5">
              <div className="flex items-center gap-1.5 px-2 pt-0.5 text-xs font-semibold text-accent"><Link2 size={14} /> {blockLabel(b.len)}</div>
              {s.session_exercises.slice(b.start, b.start + b.len).map(card)}
            </div>
          ))
        })()}

        {s.finished_at && <ShareButton s={s} />}

        {s.finished_at && <SocialSection sessionId={s.id} mine={mine} owner={s} />}

        {mine && s.finished_at && (
          <button className="btn-secondary w-full" onClick={async () => {
            try {
              if (await startEdit(s.id)) nav(`/workout/${s.id}`)
            } catch (e) { toast(`Nem sikerült megnyitni: ${(e as Error).message}`, { tone: 'error' }) }
          }}><Pencil size={16} /> Edzés javítása</button>
        )}
        {mine && <button className="btn-danger w-full" onClick={remove}>Edzés törlése</button>}
      </div>
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-lg font-bold">{value}</div>
      <div className="text-xs text-zinc-500">{label}</div>
    </div>
  )
}

function avgPace(s: SessionFull, exerciseById: ReturnType<typeof useApp>['exerciseById']) {
  const sets = s.session_exercises
    .filter((se) => exerciseById(se.exercise_id)?.tracking_type === 'distance_time')
    .flatMap((se) => se.sets.filter((x) => x.done && x.distance_m && x.duration_s))
  const d = sets.reduce((a, x) => a + Number(x.distance_m), 0)
  const t = sets.reduce((a, x) => a + Number(x.duration_s), 0)
  return pace(d || null, t || null)
}

function SocialSection({ sessionId, mine, owner }: { sessionId: string; mine: boolean; owner: { member_id: string; name: string } }) {
  const { me, memberById } = useApp()
  const { get, toggle } = useSocial([sessionId], me!.id)
  const [comments, setComments] = useState<SessionComment[] | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    fetchComments(sessionId).then(setComments).catch(() => setComments(null))
  }, [sessionId])

  const social = get(sessionId)
  if (!social && comments === null) return null
  const liked = social?.likes.includes(me!.id) ?? false

  async function send(e: React.FormEvent) {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setBusy(true)
    try {
      const c = await addComment(sessionId, me!.id, body)
      setComments((cur) => [...(cur ?? []), c])
      setText('')
      // a gazda és a beszélgetés többi résztvevője kap értesítést
      const to = [...new Set([owner.member_id, ...(comments ?? []).map((x) => x.member_id)])].filter((id) => id !== me!.id)
      void notify(to, `💬 ${me!.name} kommentelt`, `${owner.name}: „${body.slice(0, 120)}”`, `/#/session/${sessionId}`, 'social')
      setErr(null)
    } catch (e) {
      setErr(`Nem sikerült elküldeni: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string) {
    if (!(await confirmDialog('Törlöd a kommentet?', { ok: 'Törlés', danger: true }))) return
    try {
      await deleteComment(id)
      setComments((cur) => cur?.filter((c) => c.id !== id) ?? null)
    } catch (e) { setErr((e as Error).message) }
  }

  return (
    <section id="comments" className="card space-y-3">
      <div className="flex items-center gap-3">
        <button
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${liked ? 'border-accent/60 bg-accent/10 text-accent' : 'border-line-2 text-zinc-300'} disabled:opacity-50`}
          disabled={mine}
          onClick={() => toggle(sessionId, !liked, owner, me!.name)}
          aria-pressed={liked}
        >
          <Heart size={18} fill={liked ? 'currentColor' : 'none'} strokeWidth={1.75} /> {mine ? 'Lájkok' : liked ? 'Lájkoltad' : 'Lájk'}
        </button>
        <span className="text-sm text-zinc-400">
          {social?.likes.length ? social.likes.map((id) => memberById(id)?.name).join(', ') : 'Még senki nem lájkolta.'}
        </span>
      </div>
      <ul className="space-y-2">
        {comments?.map((c) => (
          <li key={c.id} className="flex items-start gap-2 text-sm">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: memberById(c.member_id)?.color }} />
            <div className="min-w-0 flex-1">
              <b className="font-semibold">{memberById(c.member_id)?.name}</b> <span className="text-xs text-zinc-600">{fmtDateTime(c.created_at)}</span>
              <p className="whitespace-pre-wrap break-words text-zinc-300">{c.body}</p>
            </div>
            {c.member_id === me!.id && <button className="text-zinc-600" onClick={() => remove(c.id)} aria-label="Komment törlése"><X size={14} /></button>}
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={send}>
        <input className="min-w-0 flex-1" placeholder="Írj egy kommentet…" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn px-3" disabled={busy || !text.trim()} aria-label="Küldés"><Send size={18} /></button>
      </form>
      {err && <p className="text-sm text-red-400">{err}</p>}
    </section>
  )
}

/** Edzéskártya képként: előnézet, majd megosztás (WhatsApp, Insta story…) vagy letöltés. */
function ShareButton({ s }: { s: SessionFull }) {
  const { memberById, exerciseById } = useApp()
  const [img, setImg] = useState<{ url: string; file: File } | null>(null)
  const [busy, setBusy] = useState(false)
  async function open() {
    setBusy(true)
    try {
      const c = drawShareCard({ session: s, member: memberById(s.member_id), exerciseById, stats: shareStats(s, exerciseById) })
      const file = await canvasFile(c, s.name)
      setImg({ url: URL.createObjectURL(file), file })
    } catch (e) {
      toast((e as Error).message, { tone: 'error' })
    } finally { setBusy(false) }
  }
  function close() {
    if (img) URL.revokeObjectURL(img.url)
    setImg(null)
  }
  return (
    <>
      <button className="btn-secondary w-full" onClick={open} disabled={busy}><ImageIcon size={16} /> {busy ? 'Készül…' : 'Megosztás képként'}</button>
      {img && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/85 p-4" onClick={close}>
          <img src={img.url} alt="Edzéskártya" className="max-h-[70vh] w-auto rounded-2xl border border-line-2" onClick={(e) => e.stopPropagation()} />
          <div className="flex w-full max-w-sm gap-2" onClick={(e) => e.stopPropagation()}>
            <button className="btn-secondary flex-1" onClick={close}>Mégse</button>
            <button className="btn flex-1" onClick={async () => {
              const r = await shareFile(img.file, s.name)
              if (r === 'downloaded') toast('A kép letöltve.', { tone: 'ok' })
              if (r !== 'cancelled') close()
            }}><Share2 size={16} /> Megosztás</button>
          </div>
        </div>
      )}
    </>
  )
}
