import { confirmDialog, useBackToClose } from './Dialogs'
import { BellRing, CalendarClock, Check, Clock, Send, UserPlus, Users, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { createInvites, deleteInvite, fetchInvites, updateInvite } from '../lib/api'
import { enablePush, isIosBrowser, notify, pushConfigured, pushSupported } from '../lib/push'
import { useApp } from '../lib/store'
import type { Invite } from '../lib/types'

const DAY_MS = 864e5
/** Ide visz a meghívásos értesítés: a Főoldal Csapat füle. */
const INVITE_URL = '/#/?tab=team'

function dayStart(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

/** „Ma”, „Holnap”, „Szombat (dec. 19.)” */
function dayLabel(iso: string | Date) {
  const d = new Date(iso)
  const diff = Math.round((dayStart(d).getTime() - dayStart(new Date()).getTime()) / DAY_MS)
  const wd = d.toLocaleDateString('hu-HU', { weekday: 'long' })
  const date = d.toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })
  if (diff === 0) return `Ma (${wd})`
  if (diff === 1) return `Holnap (${wd})`
  if (diff === -1) return 'Tegnap'
  return `${wd[0].toUpperCase()}${wd.slice(1)} (${date})`
}

const timeLabel = (iso: string | Date) => new Date(iso).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })

const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/** Meghívás közös edzésre: kit, melyik napon, hánykor, milyen edzés. */
export function InviteSheet({ title: initialTitle, templateId, date, time: initialTime, onClose, onSent }: {
  title?: string
  time?: string
  templateId?: string | null
  date?: Date
  onClose: () => void
  onSent?: () => void
}) {
  const { me, members } = useApp()
  const others = members.filter((m) => m.id !== me!.id)
  const [to, setTo] = useState<string[]>([])
  const base = dayStart(date ?? new Date())
  const days = Array.from({ length: 7 }, (_, i) => new Date(dayStart(new Date()).getTime() + i * DAY_MS))
  const [day, setDay] = useState(days.findIndex((d) => d.getTime() === base.getTime()) < 0 ? 0 : days.findIndex((d) => d.getTime() === base.getTime()))
  const [time, setTime] = useState(initialTime || '17:00')
  const [title, setTitle] = useState(initialTitle ?? 'Edzés')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useBackToClose(onClose)

  async function send() {
    const [h, m] = time.split(':').map(Number)
    const start = new Date(days[day])
    start.setHours(h || 0, m || 0, 0, 0)
    if (start.getTime() < Date.now() - 15 * 60e3) return setErr('Ez az időpont már elmúlt.')
    setBusy(true)
    setErr(null)
    try {
      await createInvites(to.map((id) => ({
        from_member: me!.id, to_member: id, template_id: templateId ?? null, title: title.trim() || 'Edzés',
        starts_at: start.toISOString(), note: note.trim() || null,
      })))
      void notify(to, `📅 ${me!.name} edzeni hív`, `${dayLabel(start)} ${timeLabel(start)} – ${title.trim() || 'Edzés'}${note.trim() ? ` · ${note.trim()}` : ''}`, INVITE_URL)
      onSent?.()
      onClose()
    } catch (e) {
      const msg = (e as Error).message
      setErr(msg.includes('invites') || msg.includes('schema cache') ? 'A meghíváshoz először le kell futtatni a 006-os SQL frissítést a Supabase-ben.' : msg)
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div className="mx-auto max-h-[90dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-t-3xl border-t border-line-2 bg-panel p-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto h-1 w-10 rounded-full bg-zinc-700" />
        <h2 className="flex items-center gap-2 text-lg font-semibold"><UserPlus size={20} className="text-accent" /> Meghívás közös edzésre</h2>

        <section className="space-y-2">
          <div className="label">Kit hívsz?</div>
          <div className="flex flex-wrap gap-2">
            {others.map((m) => (
              <button key={m.id} className={to.includes(m.id) ? 'chip-on' : 'chip'} aria-pressed={to.includes(m.id)}
                onClick={() => setTo(to.includes(m.id) ? to.filter((x) => x !== m.id) : [...to, m.id])}>{m.name}</button>
            ))}
            {others.length > 1 && <button className="chip" onClick={() => setTo(others.map((m) => m.id))}>Mindenki</button>}
          </div>
        </section>

        <section className="space-y-2">
          <div className="label">Melyik nap?</div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {days.map((d, i) => (
              <button key={i} className={`${day === i ? 'chip-on' : 'chip'} shrink-0`} onClick={() => setDay(i)}>
                {i === 0 ? 'Ma' : i === 1 ? 'Holnap' : `${d.toLocaleDateString('hu-HU', { weekday: 'short' })} ${d.getDate()}.`}
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1"><span className="label block">Hánykor?</span>
            <input type="time" className="w-full" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
          <label className="space-y-1"><span className="label block">Milyen edzés?</span>
            <input className="w-full" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
          </label>
        </div>
        <input className="w-full" placeholder="Üzenet (nem kötelező), pl. „a szokásos teremben”" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />

        {err && <p className="text-sm text-red-400">{err}</p>}
        <button className="btn w-full" disabled={busy || !to.length || !time} onClick={send}><Send size={18} /> Meghívás küldése</button>
      </div>
    </div>
  )
}

/** Hány meghívás vagy időpont-javaslat vár az én válaszomra. */
export function waitingForMe(list: Invite[], myId: string): number {
  const now = Date.now() - 2 * 3600e3
  return list.filter((i) => (i.to_member === myId && i.status === 'pending' && Date.parse(i.starts_at) > now) || (i.from_member === myId && i.status === 'proposed')).length
}

/** Főoldali kártya: meghívások, válaszok és a közelgő közös edzések. Ha nincs egy sem, nem foglal helyet. */
export function InvitesCard({ refreshKey = 0, onInvite, onChanged }: { refreshKey?: number; onInvite: () => void; onChanged?: () => void }) {
  const { me, memberById } = useApp()
  const [list, setList] = useState<Invite[] | null>(null)
  const [proposing, setProposing] = useState<Invite | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(() => fetchInvites(me!.id).then(setList).catch(() => setList(null)), [me])
  useEffect(() => { void load() }, [load, refreshKey])

  if (!list) return null
  const name = (id: string) => memberById(id)?.name ?? '?'
  const when = (iso: string) => `${dayLabel(iso)} ${timeLabel(iso)}`

  async function act(fn: () => Promise<void>) {
    try { await fn(); setErr(null); await load(); onChanged?.() } catch (e) { setErr((e as Error).message) }
  }

  const accept = (i: Invite) => act(async () => {
    await updateInvite(i.id, { status: 'accepted' })
    void notify([i.from_member], `🙌 ${me!.name} jön edzeni!`, `${when(i.starts_at)} – ${i.title}`, INVITE_URL)
  })
  const decline = (i: Invite) => act(async () => {
    await updateInvite(i.id, { status: 'declined' })
    void notify([i.from_member], `🙅 ${me!.name} most nem ér rá`, `${when(i.starts_at)} – ${i.title}`, INVITE_URL)
  })
  const acceptProposal = (i: Invite) => act(async () => {
    await updateInvite(i.id, { status: 'accepted', starts_at: i.proposed_at!, proposed_at: null })
    void notify([i.to_member], `👍 ${me!.name} elfogadta az időpontot`, `${when(i.proposed_at!)} – ${i.title}`, INVITE_URL)
  })
  const rejectProposal = (i: Invite) => act(async () => {
    await updateInvite(i.id, { status: 'declined' })
    void notify([i.to_member], `🤔 ${me!.name}: a javasolt időpont nem jó`, `${i.title}`, INVITE_URL)
  })
  const cancel = (i: Invite) => act(async () => {
    if (!(await confirmDialog('Visszavonod a meghívást?', { ok: 'Visszavonás', danger: true }))) return
    await deleteInvite(i.id)
    if (i.status !== 'declined') void notify([i.to_member], `↩️ ${me!.name} visszavonta a meghívást`, `${when(i.starts_at)} – ${i.title}`, INVITE_URL)
  })

  const now = Date.now() - 2 * 3600e3
  const incoming = list.filter((i) => i.to_member === me!.id && (i.status === 'pending' || i.status === 'proposed') && Date.parse(i.starts_at) > now)
  const outgoing = list.filter((i) => i.from_member === me!.id && i.status !== 'accepted' && (Date.parse(i.starts_at) > now || i.proposed_at))
  // elfogadott közös edzések, szervezőnként és időpontonként csoportosítva
  const groups = new Map<string, { i: Invite; people: Set<string> }>()
  for (const i of list.filter((x) => x.status === 'accepted' && Date.parse(x.starts_at) > now)) {
    const key = `${i.from_member}|${i.starts_at}|${i.title}`
    const g = groups.get(key) ?? { i, people: new Set([i.from_member]) }
    g.people.add(i.to_member)
    groups.set(key, g)
  }
  const upcoming = [...groups.values()].sort((a, b) => Date.parse(a.i.starts_at) - Date.parse(b.i.starts_at))

  if (!incoming.length && !outgoing.length && !upcoming.length)
    return <PushHint />

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between">
        <span className="label flex items-center gap-1.5"><CalendarClock size={13} /> Közös edzések</span>
        <button className="flex items-center gap-1 text-xs text-accent" onClick={onInvite}><UserPlus size={14} /> Meghívás</button>
      </div>

      {incoming.map((i) => (
        <div key={i.id} className="space-y-2 rounded-xl border border-accent/40 bg-accent/5 p-3">
          <div className="text-sm"><b>{name(i.from_member)}</b> edzeni hív</div>
          <div className="text-lg font-semibold">{when(i.starts_at)}</div>
          <div className="text-sm text-zinc-400">{i.title}{i.note && ` · „${i.note}”`}</div>
          {i.status === 'proposed' ? (
            <p className="text-sm text-amber-300">Te ezt javasoltad: {when(i.proposed_at!)} – vár {name(i.from_member)} válaszára.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button className="btn px-2 py-2 text-sm" onClick={() => accept(i)}><Check size={16} /> Megyek</button>
              <button className="btn-secondary px-2 py-2 text-sm" onClick={() => setProposing(i)}><Clock size={16} /> Másikor</button>
              <button className="btn-secondary px-2 py-2 text-sm text-zinc-300" onClick={() => decline(i)}><X size={16} /> Nem jó</button>
            </div>
          )}
        </div>
      ))}

      {outgoing.map((i) => (
        <div key={i.id} className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
          <div className="min-w-0 flex-1">
            <div><b>{name(i.to_member)}</b> · {i.title}</div>
            <div className="text-zinc-400">{when(i.starts_at)}</div>
            {i.status === 'pending' && <div className="text-xs text-zinc-500">Válaszra vár</div>}
            {i.status === 'declined' && <div className="text-xs text-red-300">Most nem ér rá</div>}
            {i.status === 'proposed' && (
              <div className="mt-2 space-y-2">
                <div className="text-amber-300">Inkább ekkor: <b>{when(i.proposed_at!)}</b></div>
                <div className="flex gap-2">
                  <button className="btn px-3 py-1.5 text-sm" onClick={() => acceptProposal(i)}><Check size={15} /> Jó</button>
                  <button className="btn-secondary px-3 py-1.5 text-sm" onClick={() => rejectProposal(i)}>Nem jó</button>
                </div>
              </div>
            )}
          </div>
          <button className="text-zinc-600" onClick={() => cancel(i)} aria-label="Meghívás visszavonása"><X size={16} /></button>
        </div>
      ))}

      {upcoming.map(({ i, people }) => (
        <div key={i.id} className="flex items-center gap-3 rounded-xl bg-panel-2 p-3">
          <Users size={18} className="shrink-0 text-accent" />
          <div className="min-w-0 text-sm">
            <div className="font-semibold">{when(i.starts_at)} · {i.title}</div>
            <div className="truncate text-zinc-400">{[...people].map(name).join(', ')}</div>
          </div>
        </div>
      ))}

      {err && <p className="text-sm text-red-400">{err}</p>}
      <PushHint inline />
      {proposing && (
        <ProposeSheet invite={proposing} onClose={() => setProposing(null)} onDone={async (at) => {
          const i = proposing
          setProposing(null)
          await act(async () => {
            await updateInvite(i.id, { status: 'proposed', proposed_at: at.toISOString() })
            void notify([i.from_member], `🕒 ${me!.name} másik időpontot javasol`, `${when(at.toISOString())} – ${i.title}`, INVITE_URL)
          })
        }} />
      )}
    </section>
  )
}

function ProposeSheet({ invite, onClose, onDone }: { invite: Invite; onClose: () => void; onDone: (at: Date) => void }) {
  const [value, setValue] = useState(toLocalInput(new Date(Date.parse(invite.starts_at) + 3600e3)))
  useBackToClose(onClose)
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70" onClick={onClose}>
      <div className="mx-auto w-full max-w-xl space-y-3 rounded-t-3xl border-t border-line-2 bg-panel p-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }} onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold">Másik időpont javaslása</h2>
        <p className="text-sm text-zinc-400">Eredetileg: {dayLabel(invite.starts_at)} {timeLabel(invite.starts_at)}</p>
        <input type="datetime-local" className="w-full" value={value} onChange={(e) => setValue(e.target.value)} />
        <button className="btn w-full" disabled={!value} onClick={() => onDone(new Date(value))}><Send size={18} /> Javaslat küldése</button>
      </div>
    </div>
  )
}

const HINT_KEY = 'edzesnaplo.pushHintDismissed'

/** Felajánlja az értesítések bekapcsolását, ha még nincs. */
function PushHint({ inline }: { inline?: boolean }) {
  const { me } = useApp()
  const [hidden, setHidden] = useState(() => localStorage.getItem(HINT_KEY) === '1')
  const [msg, setMsg] = useState<string | null>(null)
  if (hidden || !pushConfigured || (!pushSupported() && !isIosBrowser())) return null
  if (pushSupported() && Notification.permission !== 'default') return null
  const body = isIosBrowser()
    ? 'iPhone-on az értesítésekhez tedd ki az appot a kezdőképernyőre (Megosztás → Főképernyőhöz adás), és onnan nyisd meg.'
    : 'Kapcsold be az értesítéseket, hogy lásd, ha valaki edzeni hív.'
  return (
    <div className={`${inline ? '' : 'card'} flex items-start gap-3 text-sm`}>
      <BellRing size={18} className="mt-0.5 shrink-0 text-accent" />
      <div className="flex-1 space-y-2">
        <p className="text-zinc-300">{msg ?? body}</p>
        {!isIosBrowser() && !msg && (
          <button className="btn-secondary px-3 py-1.5 text-sm" onClick={() => enablePush(me!.id).then(() => setMsg('Értesítések bekapcsolva.')).catch((e) => setMsg(e.message))}>Bekapcsolom</button>
        )}
      </div>
      <button className="text-zinc-600" aria-label="Elrejtés" onClick={() => { localStorage.setItem(HINT_KEY, '1'); setHidden(true) }}><X size={16} /></button>
    </div>
  )
}
