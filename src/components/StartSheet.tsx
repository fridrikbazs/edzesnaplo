import { toast, useBackToClose } from './Dialogs'
import { InviteSheet } from './Invites'
import RetroSheet from './RetroSheet'
import { QuickRunSheet } from './Running'
import { useNavigate } from 'react-router-dom'
import { CalendarCheck, CalendarClock, ClipboardList, Footprints, History, Plus, UserPlus } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { fetchFinishedSessions, fetchPlan, fetchTemplates, type PlanFull, type TemplateFull } from '../lib/api'
import { withCache } from '../lib/cache'
import { fmtDate } from '../lib/format'
import { todayWeekday } from '../lib/planner'
import { useStartWorkout } from '../lib/start'
import { useApp } from '../lib/store'
import type { SessionFull } from '../lib/types'

/** Az alsó menü középső gombja: minden edzésindítás egy helyen. */
export default function StartSheet({ onClose }: { onClose: () => void }) {
  const { me, exercises, exerciseById } = useApp()
  const start = useStartWorkout()
  const nav = useNavigate()
  const [templates, setTemplates] = useState<TemplateFull[]>([])
  const [plan, setPlan] = useState<PlanFull | null>(null)
  const [last, setLast] = useState<SessionFull | null>(null)
  const [busy, setBusy] = useState(false)
  const [quickRun, setQuickRun] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [retro, setRetro] = useState(false)
  useBackToClose(onClose)

  useEffect(() => {
    fetchTemplates().then(setTemplates).catch(() => {})
    fetchPlan(me!.id).then(setPlan)
    withCache(`last.${me!.id}`, () => fetchFinishedSessions({ memberId: me!.id, limit: 1 }))
      .then((l) => setLast(l[0] ?? null)).catch(() => {})
  }, [me])

  const go = async (opts: Parameters<typeof start>[0]) => {
    setBusy(true)
    await start(opts)
    onClose()
  }

  const mine = templates.filter((t) => t.member_id === me!.id && t.template_exercises.length > 0)
  const todayDay = plan?.plan_days.find((d) => d.weekday === todayWeekday())
  const today = todayDay && templates.find((t) => t.id === todayDay.template_id)
  const run = exercises.find((e) => e.name === 'Futás')

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div
        className="mx-auto max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700" />
        <h2 className="mb-3 text-lg font-semibold">Edzés indítása</h2>
        <div className="space-y-2">
          {today && (
            <Option icon={<CalendarCheck size={20} />} title={`Mai edzés: ${today.name}`} sub="A heti tervedből" primary disabled={busy} onClick={() => go({ template: today })} />
          )}
          <div className="grid grid-cols-2 gap-2">
            <Option icon={<Plus size={20} />} title="Üres edzés" disabled={busy} onClick={() => go({})} />
            {run && <Option icon={<Footprints size={20} />} title="Futás most" sub="Elindítod, a végén beírod a távot és az időt" disabled={busy} onClick={() => go({ exercise: run })} />}
            <Option icon={<Footprints size={20} />} title="Futás utólag rögzítése" sub="Táv + idő, vagy fájl az órádból" disabled={busy} onClick={() => setQuickRun(true)} />
            <Option icon={<CalendarClock size={20} />} title="Edzés utólag" sub="Elfelejtetted rögzíteni? Add meg, kb. melyik nap volt" disabled={busy} onClick={() => setRetro(true)} />
          </div>
          <Option icon={<UserPlus size={20} />} title="Edzőtárs meghívása" sub="Közös edzés: kit, mikor, mire hívsz" disabled={busy} onClick={() => setInviting(true)} />
          {last && (
            <Option
              icon={<History size={20} />}
              title="Legutóbbi megismétlése"
              sub={`${last.name} · ${fmtDate(last.started_at)} · ${last.session_exercises.map((se) => exerciseById(se.exercise_id)?.name).filter(Boolean).slice(0, 3).join(', ')}`}
              disabled={busy}
              onClick={() => go({ repeat: last })}
            />
          )}
        </div>

        {mine.length > 0 && (
          <>
            <h3 className="label mb-2 mt-5">Sablonjaim</h3>
            <div className="space-y-2">
              {mine.map((t) => (
                <Option key={t.id} icon={<ClipboardList size={20} />} title={t.name}
                  sub={[...t.template_exercises].sort((a, b) => a.position - b.position).map((te) => exerciseById(te.exercise_id)?.name).filter(Boolean).join(', ')}
                  disabled={busy} onClick={() => go({ template: t })} />
              ))}
            </div>
          </>
        )}
        <Link to="/plan" className="btn-ghost mt-3 w-full" onClick={onClose}>Sablonok és heti terv kezelése</Link>
        {inviting && <InviteSheet onClose={() => setInviting(false)} onSent={() => { toast('Meghívás elküldve.', { tone: 'ok' }); setTimeout(onClose, 450) }} />}
        {retro && <RetroSheet onClose={() => { setRetro(false); onClose() }} />}
        {quickRun && <QuickRunSheet onClose={() => setQuickRun(false)} onSaved={(id) => { setQuickRun(false); setTimeout(() => { nav(`/session/${id}`, { replace: true }); onClose() }, 450) }} />}
      </div>
    </div>
  )
}

function Option({ icon, title, sub, onClick, disabled, primary }: {
  icon: ReactNode; title: string; sub?: string; onClick: () => void; disabled?: boolean; primary?: boolean
}) {
  return (
    <button
      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] disabled:opacity-50 ${primary ? 'border-accent/50 bg-accent/10' : 'border-line bg-panel-2'}`}
      disabled={disabled}
      onClick={onClick}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${primary ? 'bg-accent text-black' : 'bg-white/5 text-accent'}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        {sub && <span className="block truncate text-xs text-zinc-500">{sub}</span>}
      </span>
    </button>
  )
}
