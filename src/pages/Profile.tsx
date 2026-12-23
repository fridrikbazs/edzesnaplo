import { Bell, BellOff, Check, Download, Dumbbell, FileJson, Flame, Footprints, HeartPulse, LogOut, Pencil, PersonStanding, Settings, Sparkles, UsersRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { readCache, withCache } from '../lib/cache'
import { fetchSessionDates } from '../lib/api'
import { weekStreak } from '../lib/stats'
import { missingBasics } from '../lib/strength'
import Header from '../components/Header'
import { parseNum } from '../lib/format'
import { exportCsv, exportJson } from '../lib/export'
import { wrappedYear } from '../components/WrappedBanner'
import { BodyLogCard, InjuryCard, TrainingPrefsCard } from '../components/BodyLog'
import { currentSubscription, disablePush, enablePush, isIosBrowser, NOTIFY_GROUPS, NOTIFY_KINDS, pushConfigured, pushSupported, saveNotifyPrefs, reminderHealth, testPush, type PushTestResult } from '../lib/push'
import type { NotifyKind } from '../lib/types'
import { useApp } from '../lib/store'
import { useSwipeTabs } from '../lib/swipe'
import { db, must } from '../lib/supabase'

export default function Profile() {
  const { me, reloadMembers, setMe, logout } = useApp()
  const [sex, setSex] = useState<'male' | 'female' | ''>(me!.sex ?? '')
  const [birthYear, setBirthYear] = useState(me!.birth_year ? String(me!.birth_year) : '')
  const [height, setHeight] = useState(me!.height_cm ? String(Number(me!.height_cm)) : '')
  const [weight, setWeight] = useState(me!.body_weight_kg ? String(Number(me!.body_weight_kg)) : '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  // minden mező magától mentődik (mezőből kilépéskor), így Mentés gomb nélkül sem vész el semmi
  async function save(over: { sex?: 'male' | 'female' | '' } = {}) {
    const by = parseNum(birthYear)
    const next = { sex: (over.sex ?? sex) || null, birth_year: by ? Math.round(by) : null, height_cm: parseNum(height), body_weight_kg: parseNum(weight) }
    const cur = { sex: me!.sex ?? null, birth_year: me!.birth_year ?? null, height_cm: me!.height_cm == null ? null : Number(me!.height_cm), body_weight_kg: me!.body_weight_kg == null ? null : Number(me!.body_weight_kg) }
    if (JSON.stringify(next) === JSON.stringify(cur)) return
    setBusy(true)
    setMsg(null)
    try {
      must(await db().from('members').update({
        sex: next.sex,
        birth_year: next.birth_year,
        height_cm: next.height_cm,
        body_weight_kg: next.body_weight_kg,
      }).eq('id', me!.id))
      await reloadMembers()
      setMsg({ ok: true, text: 'Elmentve.' })
    } catch (e) {
      const t = (e as Error).message
      setMsg({ ok: false, text: t.includes('check') ? 'Valamelyik érték nem reális, nézd át.' : t.includes('column') ? 'Hiányzik az adatbázis frissítés (002_profile.sql).' : t })
    } finally {
      setBusy(false)
    }
  }

  const bmi = parseNum(height) && parseNum(weight) ? parseNum(weight)! / (parseNum(height)! / 100) ** 2 : null
  const age = me!.birth_year ? new Date().getFullYear() - me!.birth_year : null
  const missing = missingBasics(me!)
  const [editing, setEditing] = useState(missing.length > 0)
  const [params, setParams] = useSearchParams()
  const tab = (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'body') as TabId
  const setTab = (id: TabId) => setParams(id === 'body' ? {} : { tab: id }, { replace: true })
  useSwipeTabs(TABS.map((t) => t.id), tab, setTab)
  const [dates, setDates] = useState<{ member_id: string; started_at: string }[] | null>(() => readCache('dates'))
  useEffect(() => { withCache('dates', fetchSessionDates).then(setDates).catch(() => {}) }, [])
  const mine = (dates ?? []).filter((d) => d.member_id === me!.id)
  const year = new Date().getFullYear()
  const thisYear = mine.filter((d) => new Date(d.started_at).getFullYear() === year).length
  const streak = dates ? weekStreak(dates, me!.id) : 0
  const injuries = (me!.injuries ?? []).length

  return (
    <>
      <Header back title="Profilom" />
      <div className="space-y-3 p-3">
        {/* fejléc: ki vagyok, és a legfontosabb számok egy pillantásra */}
        <section className="relative overflow-hidden rounded-3xl border border-accent-2/25 bg-panel p-4">
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent-2/20 blur-3xl" />
          <div className="relative flex items-center gap-3">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-2xl font-black text-black" style={{ background: me!.color }}>{me!.name.slice(0, 1)}</span>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-bold">{me!.name}</h1>
              <p className="flex flex-wrap gap-x-3 text-sm text-zinc-400">
                <span><span className="font-semibold text-accent-2">{thisYear}</span> edzés idén</span>
                {streak > 0 && <span className="flex items-center gap-1"><Flame size={14} className="text-amber-300" /><span className="font-semibold text-zinc-200">{streak}</span> hét sorozat</span>}
              </p>
            </div>
            <button className={`${editing ? 'chip-on' : 'chip'} flex items-center gap-1 text-xs`} onClick={() => setEditing(!editing)}>
              {editing ? <><Check size={13} /> Kész</> : <><Pencil size={13} /> Adatok</>}
            </button>
          </div>
          <div className="relative mt-4 grid grid-cols-4 gap-2">
            <Fact label="Testsúly" value={parseNum(weight) ? `${parseNum(weight)!.toLocaleString('hu-HU')}` : '–'} unit="kg" />
            <Fact label="Magasság" value={parseNum(height) ? `${parseNum(height)}` : '–'} unit="cm" />
            <Fact label="Kor" value={age ? String(age) : '–'} unit="év" />
            <Fact label="BMI" value={bmi ? bmi.toLocaleString('hu-HU', { maximumFractionDigits: 1 }) : '–'} />
          </div>
          {missing.length > 0 && (
            <p className="relative mt-3 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
              <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-amber-400 text-[11px] font-black text-black">!</span>
              Hiányzik: {missing.join(', ')}. Ezekből számoljuk az erőszintedet, a relatív erőt és a pulzuszónákat.
            </p>
          )}
          {editing && (
            <div className="relative mt-4 space-y-3 border-t border-line pt-4">
              <div className="grid grid-cols-2 gap-2">
                <button className={sex === 'male' ? 'chip-2-on py-2' : 'chip py-2'} onClick={() => { setSex('male'); void save({ sex: 'male' }) }}>Férfi</button>
                <button className={sex === 'female' ? 'chip-2-on py-2' : 'chip py-2'} onClick={() => { setSex('female'); void save({ sex: 'female' }) }}>Nő</button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1"><span className="label block">Testsúly (kg)</span>
                  <input className="w-full focus:border-accent-2" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} onBlur={() => void save()} placeholder="80" />
                </label>
                <label className="space-y-1"><span className="label block">Magasság (cm)</span>
                  <input className="w-full focus:border-accent-2" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} onBlur={() => void save()} placeholder="180" />
                </label>
                <label className="space-y-1"><span className="label block">Születési év</span>
                  <input className="w-full focus:border-accent-2" inputMode="numeric" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} onBlur={() => void save()} placeholder="1995" />
                </label>
              </div>
              <p className={`text-xs ${msg ? (msg.ok ? 'text-emerald-400' : 'text-red-400') : 'text-zinc-500'}`}>
                {busy ? 'Mentés…' : msg ? msg.text : 'Automatikusan mentődik. Az izomtérkép erőszintjeihez kell, a többiek is látják.'}
              </p>
            </div>
          )}
        </section>

        {/* gyors elérés */}
        <div className="grid grid-cols-2 gap-2">
          <Link to="/stats?tab=body" className="card flex items-center gap-2 px-3 py-3 active:bg-white/5">
            <PersonStanding size={20} className="shrink-0 text-accent-2" />
            <span className="text-sm font-semibold leading-tight">Izomtérkép<span className="block text-xs font-normal text-zinc-500">erőszintjeid</span></span>
          </Link>
          <Link to={`/wrapped/${wrappedYear() ?? year}`} className="card flex items-center gap-2 px-3 py-3 active:bg-white/5">
            <Sparkles size={20} className="shrink-0 text-amber-300" />
            <span className="text-sm font-semibold leading-tight">Wrapped {wrappedYear() ?? year}<span className="block text-xs font-normal text-zinc-500">az éved történetként</span></span>
          </Link>
        </div>

        {/* szekciók */}
        <div className="pt-1" role="tablist">
          <div className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-panel p-1">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id}
                className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${tab === t.id ? 'bg-accent-2/15 text-accent-2' : 'text-zinc-400'}`}
                onClick={() => setTab(t.id)}>
                <t.icon size={18} strokeWidth={1.75} />{t.label}
                {t.id === 'body' && injuries > 0 && <span className="absolute right-2 top-1 h-1.5 w-1.5 rounded-full bg-amber-400" />}
              </button>
            ))}
          </div>
        </div>

        {tab === 'body' && <>
          <BodyLogCard />
          <InjuryCard />
        </>}
        {tab === 'training' && <>
          <TrainingPrefsCard />
          <RunGoalCard />
        </>}
        {tab === 'notify' && <PushCard memberId={me!.id} />}
        {tab === 'account' && <>
          <BackupCard />
          <section className="card space-y-1 p-2">
            <button className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left active:bg-white/5" onClick={() => setMe(null)}>
              <UsersRound size={18} className="text-zinc-400" /><span className="flex-1 text-sm">Másik tag vagyok</span>
            </button>
            <button className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left text-red-300 active:bg-red-500/10" onClick={logout}>
              <LogOut size={18} /><span className="flex-1 text-sm">Kilépés ezen az eszközön</span>
            </button>
          </section>
        </>}
      </div>
    </>
  )
}

type TabId = 'body' | 'training' | 'notify' | 'account'
const TABS: { id: TabId; label: string; icon: typeof Bell }[] = [
  { id: 'body', label: 'Test', icon: HeartPulse },
  { id: 'training', label: 'Edzés', icon: Dumbbell },
  { id: 'notify', label: 'Értesítés', icon: Bell },
  { id: 'account', label: 'Fiók', icon: Settings },
]

function Fact({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] px-2 py-2.5 text-center">
      <div className="text-lg font-bold leading-none tabular">{value}{unit && value !== '–' && <span className="ml-0.5 text-[11px] font-medium text-zinc-500">{unit}</span>}</div>
      <div className="mt-1 text-[10px] font-medium uppercase tracking-wider text-accent-2/80">{label}</div>
    </div>
  )
}

/** Push értesítések (edzésmeghívások) be- és kikapcsolása ezen az eszközön. */
function PushCard({ memberId }: { memberId: string }) {
  const [on, setOn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => { currentSubscription().then((s) => setOn(Boolean(s))).catch(() => setOn(false)) }, [])

  if (!pushConfigured) return null
  let text = 'Értesítést kapsz meghívásokról, emlékeztetőkről, a csapat edzéseiről és rekordjairól, a sörszámlálóról és hetente egy összefoglalót. Lent egyenként kikapcsolhatod őket.'
  if (!pushSupported()) text = isIosBrowser()
    ? 'iPhone-on az értesítésekhez tedd ki az appot a kezdőképernyőre (Safari: Megosztás → Főképernyőhöz adás), és onnan nyisd meg. iOS 16.4 vagy újabb kell.'
    : 'Ez a böngésző nem támogatja az értesítéseket.'
  else if (Notification.permission === 'denied') text = 'Az értesítések le vannak tiltva ennél az oldalnál. A böngésző vagy a telefon beállításaiban engedélyezheted.'

  async function toggle() {
    setBusy(true)
    setMsg(null)
    try {
      if (on) { await disablePush(); setOn(false) } else { await enablePush(memberId, setMsg); setOn(true); setMsg('Kész! Ezen a telefonon mostantól kapsz értesítést.') }
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card space-y-3">
      <div className="flex items-center gap-3">
        {on ? <Bell size={20} className="text-accent-2" /> : <BellOff size={20} className="text-zinc-500" />}
        <div className="flex-1 font-semibold">Értesítések ezen az eszközön</div>
        {pushSupported() && Notification.permission !== 'denied' && on !== null && (
          <button className={on ? 'chip-on' : 'btn px-3 py-1.5 text-sm'} disabled={busy} onClick={toggle} aria-pressed={on}>{busy ? '…' : on ? 'Bekapcsolva' : 'Bekapcsolom'}</button>
        )}
      </div>
      <p className="text-sm text-zinc-400">{text}</p>
      {msg && <p className={`text-sm ${busy ? 'text-zinc-300' : on ? 'text-accent' : 'text-red-400'}`}>{msg}</p>}
      {on && <PushTest memberId={memberId} />}
      <NotifyPrefs />
    </div>
  )
}

/** Tesztüzenet a saját eszközökre: eszközönként kiírja, sikerült-e, és ha nem, miért. */
function PushTest({ memberId }: { memberId: string }) {
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<PushTestResult | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [timer, setTimer] = useState<{ ok: boolean; text: string } | null>(null)
  async function run() {
    setBusy(true); setErr(null); setRes(null); setTimer(null)
    reminderHealth().then(setTimer).catch(() => {})
    try { setRes(await testPush(memberId)) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  const d = res?.diag
  const problems = [
    d && !d.configured && 'A Vercelen hiányzik a VITE_VAPID_PUBLIC_KEY vagy a VAPID_PRIVATE_KEY.',
    d && d.configured && !d.pairOk && 'A Vercelen beállított két VAPID kulcs nem egy párból való. Másold be mindkettőt újra ugyanabból a kulcsfájlból, és redeployolj.',
    d && d.clientKeyMatches === false && 'Az app régi nyilvános kulccsal készült. Redeploy után nyisd meg újra az appot.',
    d && !d.subjectSet && 'Javasolt a Vercelen egy VAPID_SUBJECT változó (pl. mailto:valaki@gmail.com), az Apple erre érzékeny.',
  ].filter(Boolean) as string[]
  return (
    <div className="space-y-2 rounded-xl border border-line bg-panel-2 p-3">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-sm">Nem jön az értesítés?</span>
        <button className="btn-secondary px-3 py-1.5 text-sm" disabled={busy} onClick={run}>{busy ? 'Küldés…' : 'Teszt értesítés'}</button>
      </div>
      {err && <p className="text-sm text-red-400">{err}</p>}
      {timer && <p className={`break-words text-sm ${timer.ok ? 'text-accent' : 'text-amber-400'}`}>{timer.ok ? '✓' : '•'} {timer.text}</p>}
      {res && (
        <div className="space-y-1 text-sm">
          {res.error && <p className="text-red-400">{res.error}</p>}
          {!res.results.length && !res.error && <p className="text-amber-400">A szerveren nincs egy eszközöd sem elmentve. Kapcsold ki, majd be az értesítést.</p>}
          {res.results.map((r, i) => (
            <p key={i} className={r.ok ? 'text-accent' : 'text-red-400'}>
              {r.ok ? '✓' : '✗'} {r.service}{r.mine ? ' (ez a telefon)' : ''}: {r.ok ? 'elküldve, pár másodpercen belül meg kell jelennie' : r.error}
            </p>
          ))}
          {problems.map((p) => <p key={p} className="text-amber-400">• {p}</p>)}
          {res.sent > 0 && <p className="text-xs text-zinc-500">Ha elküldve, de mégsem jelenik meg: Android: Beállítások → Alkalmazások → Chrome (vagy az app) → Értesítések és Akkumulátor: korlátlan. iPhone: csak a főképernyőre tett appból működik, a Beállítások → Értesítések → SportSörKör alatt legyen engedélyezve.</p>}
        </div>
      )}
    </div>
  )
}

/** Melyik értesítést kéri a tag (minden eszközére érvényes). */
function NotifyPrefs() {
  const { me, reloadMembers } = useApp()
  const [prefs, setPrefs] = useState<Partial<Record<NotifyKind, boolean>>>(me!.notify_prefs ?? {})
  const [err, setErr] = useState<string | null>(null)
  async function save(next: Partial<Record<NotifyKind, boolean>>) {
    const before = prefs
    setPrefs(next)
    setErr(null)
    try {
      await saveNotifyPrefs(me!.id, next)
      void reloadMembers()
    } catch (e) {
      setPrefs(before)
      setErr((e as Error).message)
    }
  }
  const flip = (k: NotifyKind) => save({ ...prefs, [k]: prefs[k] === false })
  /** a csoport kapcsolója: ha bármelyik be van kapcsolva, mindet kikapcsolja, különben mindet be */
  const flipGroup = (kinds: NotifyKind[]) => {
    const anyOn = kinds.some((k) => prefs[k] !== false)
    save({ ...prefs, ...Object.fromEntries(kinds.map((k) => [k, !anyOn])) })
  }
  return (
    <div className="space-y-3 border-t border-line pt-3">
      <div className="label">Miről kérsz értesítést?</div>
      {NOTIFY_GROUPS.map((g) => {
        const items = NOTIFY_KINDS.filter((x) => g.kinds.includes(x.kind))
        const onCount = items.filter((x) => prefs[x.kind] !== false).length
        const single = items.length === 1
        return (
          <div key={g.id} className="rounded-2xl border border-line bg-panel-2 px-3 py-2">
            <button className="flex w-full items-center gap-3 py-1 text-left" onClick={() => (single ? flip(items[0].kind) : flipGroup(g.kinds))} role="switch" aria-checked={onCount > 0}>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{g.label}</span>
                <span className="block text-xs text-zinc-500">{single ? items[0].hint : `${g.hint} · ${onCount}/${items.length} bekapcsolva`}</span>
              </span>
              <Switch on={onCount > 0} partial={!single && onCount > 0 && onCount < items.length} />
            </button>
            {!single && (
              <div className="mt-1 space-y-0.5 border-t border-line pt-1">
                {items.map(({ kind, label, hint }) => {
                  const on = prefs[kind] !== false
                  return (
                    <button key={kind} className="flex w-full items-center gap-3 py-1.5 pl-1 text-left" onClick={() => flip(kind)} role="switch" aria-checked={on}>
                      <span className="min-w-0 flex-1"><span className="block text-sm">{label}</span><span className="block text-xs text-zinc-500">{hint}</span></span>
                      <Switch on={on} small />
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
      {err && <p className="text-sm text-red-400">{err}</p>}
    </div>
  )
}

function Switch({ on, partial, small }: { on: boolean; partial?: boolean; small?: boolean }) {
  return (
    <span className={`relative shrink-0 rounded-full transition ${small ? 'h-5 w-9' : 'h-6 w-10'} ${on ? (partial ? 'bg-accent/50' : 'bg-accent') : 'bg-zinc-700'}`}>
      <span className={`absolute top-0.5 rounded-full bg-black transition-all ${small ? 'h-4 w-4' : 'h-5 w-5'} ${on ? (small ? 'left-[18px]' : 'left-[18px]') : 'left-0.5'}`} />
    </span>
  )
}

/** Adatmentés: CSV a saját vagy a csapat edzéseiről, és teljes JSON-mentés. */
function BackupCard() {
  const { me, memberById, exerciseById } = useApp()
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  async function run(key: string, fn: () => Promise<string>) {
    setBusy(key)
    setMsg(null)
    try { setMsg({ ok: true, text: await fn() }) } catch (e) { setMsg({ ok: false, text: (e as Error).message }) } finally { setBusy(null) }
  }
  return (
    <div className="card space-y-3">
      <div className="flex items-center gap-3"><Download size={20} className="text-accent-2" /><div className="flex-1 font-semibold">Adatmentés</div></div>
      <p className="text-sm text-zinc-400">Letöltheted az edzéseket táblázatként (Excel, Google Táblázatok), sorozatonként egy sorral. A teljes mentés minden adatot tartalmaz.</p>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-secondary py-2.5 text-sm" disabled={!!busy} onClick={() => run('me', async () => `Kész: ${await exportCsv({ memberId: me!.id, memberName: me!.name }, memberById, exerciseById)} sorozat.`)}>
          {busy === 'me' ? 'Készül…' : 'Saját edzéseim (CSV)'}
        </button>
        <button className="btn-secondary py-2.5 text-sm" disabled={!!busy} onClick={() => run('all', async () => `Kész: ${await exportCsv({}, memberById, exerciseById)} sorozat.`)}>
          {busy === 'all' ? 'Készül…' : 'Az egész csapat (CSV)'}
        </button>
      </div>
      <button className="btn-ghost w-full text-sm" disabled={!!busy} onClick={() => run('json', async () => { await exportJson(); return 'Kész: teljes mentés letöltve.' })}>
        <FileJson size={16} /> {busy === 'json' ? 'Készül…' : 'Teljes mentés (JSON)'}
      </button>
      {msg && <p className={`text-sm ${msg.ok ? 'text-accent' : 'text-red-400'}`}>{msg.text}</p>}
    </div>
  )
}

/** Heti futó km cél (a Főoldalon és a Statisztikán haladás-csík mutatja). */
function RunGoalCard() {
  const { me, reloadMembers } = useApp()
  const [goal, setGoal] = useState(me!.weekly_km_goal ? String(Number(me!.weekly_km_goal)) : '')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  async function save() {
    const v = parseNum(goal)
    if ((v ?? null) === (me!.weekly_km_goal == null ? null : Number(me!.weekly_km_goal))) return
    if (v != null && (v <= 0 || v > 500)) return setMsg({ ok: false, text: '0 és 500 km közötti értéket adj meg.' })
    try {
      must(await db().from('members').update({ weekly_km_goal: v }).eq('id', me!.id))
      await reloadMembers()
      setMsg({ ok: true, text: v ? 'Elmentve.' : 'Cél törölve.' })
    } catch (e) {
      const t = (e as Error).message
      setMsg({ ok: false, text: t.includes('weekly_km_goal') ? 'Ehhez először le kell futtatni a 010-es SQL frissítést a Supabase-ben.' : t })
    }
  }
  return (
    <div className="card space-y-2">
      <div className="flex items-center gap-2 font-semibold"><Footprints size={18} className="text-accent-2" /> Heti futó cél</div>
      <label className="flex items-center gap-2">
        <input className="w-24" inputMode="decimal" placeholder="pl. 15" value={goal} onChange={(e) => setGoal(e.target.value)} onBlur={() => void save()} />
        <span className="text-sm text-zinc-400">km / hét</span>
      </label>
      <p className={`text-sm ${msg ? (msg.ok ? 'text-emerald-400' : 'text-red-400') : 'text-zinc-500'}`}>{msg ? msg.text : 'Üresen hagyva nincs cél. A többiek is látják a haladásodat.'}</p>
    </div>
  )
}
