import { Bell, BellOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import { parseNum } from '../lib/format'
import { currentSubscription, disablePush, enablePush, isIosBrowser, pushConfigured, pushSupported } from '../lib/push'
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

  async function save() {
    setBusy(true)
    setMsg(null)
    try {
      const by = parseNum(birthYear)
      must(await db().from('members').update({
        sex: sex || null,
        birth_year: by ? Math.round(by) : null,
        height_cm: parseNum(height),
        body_weight_kg: parseNum(weight),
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
        <p className="text-sm text-zinc-400">
          Ezek az adatok az izomtérképhez kellenek: az erőszintet a testsúlyodhoz, a nemedhez és a korodhoz mérjük. A többiek is látják.
        </p>
        <div className="card space-y-4">
          <div>
            <span className="label mb-1 block">Nem</span>
            <div className="grid grid-cols-2 gap-2">
              <button className={sex === 'male' ? 'chip-on py-2' : 'chip py-2'} onClick={() => setSex('male')}>Férfi</button>
              <button className={sex === 'female' ? 'chip-on py-2' : 'chip py-2'} onClick={() => setSex('female')}>Nő</button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1"><span className="label block">Testsúly (kg)</span>
              <input className="w-full" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="80" />
            </label>
            <label className="space-y-1"><span className="label block">Magasság (cm)</span>
              <input className="w-full" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="180" />
            </label>
            <label className="space-y-1"><span className="label block">Születési év</span>
              <input className="w-full" inputMode="numeric" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} placeholder="1995" />
            </label>
          </div>
          {bmi && <p className="text-sm text-zinc-400">BMI: {bmi.toFixed(1)}</p>}
          {msg && <p className={msg.ok ? 'text-emerald-400' : 'text-red-400'}>{msg.text}</p>}
          <button className="btn w-full" disabled={busy} onClick={save}>Mentés</button>
        </div>
        <PushCard memberId={me!.id} />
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
  let text = 'Értesítést kapsz, ha valaki edzeni hív, vagy válaszol a meghívásodra.'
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
    </div>
  )
}
