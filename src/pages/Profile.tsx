import { Bell, BellOff, Download, FileJson, Footprints, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import { parseNum } from '../lib/format'
import { exportCsv, exportJson } from '../lib/export'
import { wrappedYear } from '../components/WrappedBanner'
import { BodyLogCard, InjuryCard, TrainingPrefsCard } from '../components/BodyLog'
import { currentSubscription, disablePush, enablePush, isIosBrowser, NOTIFY_GROUPS, NOTIFY_KINDS, pushConfigured, pushSupported, saveNotifyPrefs, testPush, type PushTestResult } from '../lib/push'
import type { NotifyKind } from '../lib/types'
import { useApp } from '../lib/store'
import { db, must } from '../lib/supabase'

export default function Profile() {
  const { me, reloadMembers, setMe, logout } = useApp()
  const nav = useNavigate()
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

  return (
    <>
      <Header back title="Profilom" />
      <div className="space-y-4 p-3">
        <Link to={`/wrapped/${wrappedYear() ?? new Date().getFullYear()}`} className="card flex items-center gap-3 py-3 active:bg-white/5">
          <Sparkles size={20} className="shrink-0 text-amber-300" />
          <span className="flex-1 text-sm"><span className="font-semibold">Wrapped {wrappedYear() ?? new Date().getFullYear()}</span><span className="block text-zinc-500">Az éved számokban, történetként</span></span>
        </Link>
        <p className="text-sm text-zinc-400">
          Ezek az adatok az izomtérképhez kellenek: az erőszintet a testsúlyodhoz, a nemedhez és a korodhoz mérjük. A többiek is látják.
        </p>
        <div className="card space-y-4">
          <div>
            <span className="label mb-1 block">Nem</span>
            <div className="grid grid-cols-2 gap-2">
              <button className={sex === 'male' ? 'chip-on py-2' : 'chip py-2'} onClick={() => { setSex('male'); void save({ sex: 'male' }) }}>Férfi</button>
              <button className={sex === 'female' ? 'chip-on py-2' : 'chip py-2'} onClick={() => { setSex('female'); void save({ sex: 'female' }) }}>Nő</button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1"><span className="label block">Testsúly (kg)</span>
              <input className="w-full" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} onBlur={() => void save()} placeholder="80" />
            </label>
            <label className="space-y-1"><span className="label block">Magasság (cm)</span>
              <input className="w-full" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} onBlur={() => void save()} placeholder="180" />
            </label>
            <label className="space-y-1"><span className="label block">Születési év</span>
              <input className="w-full" inputMode="numeric" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} onBlur={() => void save()} placeholder="1995" />
            </label>
          </div>
          {bmi && <p className="text-sm text-zinc-400">BMI: {bmi.toFixed(1)}</p>}
          <p className={`text-sm ${msg ? (msg.ok ? 'text-emerald-400' : 'text-red-400') : 'text-zinc-500'}`}>{busy ? 'Mentés…' : msg ? msg.text : 'A változások automatikusan mentődnek.'}</p>
        </div>
        <BodyLogCard />
        <InjuryCard />
        <TrainingPrefsCard />
        <RunGoalCard />
        <PushCard memberId={me!.id} />
        <BackupCard />
        <button className="btn-secondary w-full" onClick={() => nav('/stats?tab=body')}>Izomtérkép megnyitása</button>
        <div className="flex gap-2">
          <button className="btn-ghost flex-1" onClick={() => setMe(null)}>Másik tag vagyok</button>
          <button className="btn-ghost flex-1" onClick={logout}>Kilépés</button>
        </div>
      </div>
    </>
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
        {on ? <Bell size={20} className="text-accent" /> : <BellOff size={20} className="text-zinc-500" />}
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
  async function run() {
    setBusy(true); setErr(null); setRes(null)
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
      <div className="flex items-center gap-3"><Download size={20} className="text-accent" /><div className="flex-1 font-semibold">Adatmentés</div></div>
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
      <div className="flex items-center gap-2 font-semibold"><Footprints size={18} className="text-accent" /> Heti futó cél</div>
      <label className="flex items-center gap-2">
        <input className="w-24" inputMode="decimal" placeholder="pl. 15" value={goal} onChange={(e) => setGoal(e.target.value)} onBlur={() => void save()} />
        <span className="text-sm text-zinc-400">km / hét</span>
      </label>
      <p className={`text-sm ${msg ? (msg.ok ? 'text-emerald-400' : 'text-red-400') : 'text-zinc-500'}`}>{msg ? msg.text : 'Üresen hagyva nincs cél. A többiek is látják a haladásodat.'}</p>
    </div>
  )
}
