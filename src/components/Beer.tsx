import { confirmDialog, toast } from './Dialogs'
import { Beer, Check, ChevronRight, RotateCcw, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchBeer, fmtWeekRange, openRounds, settleDebt, weekStatus, type BeerData } from '../lib/beer'
import { fmtDateTime } from '../lib/format'
import { notify } from '../lib/push'
import { useApp } from '../lib/store'
import type { BeerDebt } from '../lib/types'
import Header from './Header'

function useBeer() {
  const [data, setData] = useState<BeerData | null | undefined>(undefined)
  const [err, setErr] = useState<string | null>(null)
  const reload = useCallback(() => { fetchBeer().then(setData).catch((e) => setErr(e.message)) }, [])
  useEffect(reload, [reload])
  return { data, err, reload, setData }
}

function Mugs({ n }: { n: number }) {
  if (!n) return <span className="text-xs text-zinc-600">tiszta</span>
  return (
    <span className="flex items-center gap-0.5 text-amber-300" aria-label={`${n} kör`}>
      {Array.from({ length: Math.min(n, 4) }, (_, i) => <Beer key={i} size={16} strokeWidth={1.75} />)}
      {n > 4 && <span className="ml-0.5 text-xs font-semibold">+{n - 4}</span>}
    </span>
  )
}

/** Főoldali kártya: ki tartozik körrel, és hogy áll mindenki a heti tervvel. */
export function BeerCard() {
  const { members } = useApp()
  const { data } = useBeer()
  if (!data) return null
  const owed = openRounds(data.debts)
  const status = weekStatus(members.map((m) => m.id), data.plans, data.week)
  if (!status.some((s) => s.planned) && !owed.size) return null
  return (
    <Link to="/beer" className="card block space-y-2 active:bg-white/5">
      <div className="flex items-center gap-2">
        <Beer size={18} className="text-amber-300" strokeWidth={1.75} />
        <span className="label flex-1">Sörszámláló</span>
        <ChevronRight size={16} className="text-zinc-600" />
      </div>
      <ul className="space-y-1.5">
        {members.map((m) => {
          const s = status.find((x) => x.memberId === m.id)!
          return (
            <li key={m.id} className="flex items-center gap-2 text-sm">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m.color }} />
              <span className="flex-1 truncate">{m.name}</span>
              <span className={`w-20 text-right text-xs tabular ${!s.planned ? 'text-zinc-600' : s.done >= s.planned ? 'text-accent' : s.behind ? 'text-amber-300' : 'text-zinc-400'}`}>
                {s.planned ? `${s.done}/${s.planned} a héten` : 'nincs terv'}
              </span>
              <span className="flex w-20 justify-end"><Mugs n={owed.get(m.id) ?? 0} /></span>
            </li>
          )
        })}
      </ul>
    </Link>
  )
}

const STATUS_LABEL: Record<BeerDebt['status'], string> = { open: 'Tartozik', paid: 'Kifizetve', excused: 'Felmentve' }

/** Sörszámláló oldal: állás, szabály, előzmények, kifizetés / felmentés. */
export function BeerPage() {
  const { me, members, memberById } = useApp()
  const { data, err, reload } = useBeer()
  const [busy, setBusy] = useState<string | null>(null)

  async function settle(d: BeerDebt, status: BeerDebt['status']) {
    setBusy(d.id)
    try {
      await settleDebt(d.id, status, me!.id)
      const who = memberById(d.member_id)?.name ?? '?'
      if (status === 'paid') void notify(members.map((m) => m.id).filter((id) => id !== me!.id), '🍺 Sörszámláló', `${d.member_id === me!.id ? `${who} kifizette` : `${me!.name} szerint ${who} kifizette`} a kört (${fmtWeekRange(d.week_start)}). Egészségedre!`, '/#/beer', 'beer')
      if (status === 'excused') void notify(members.map((m) => m.id).filter((id) => id !== me!.id), '🍺 Sörszámláló', `${me!.name} felmentést adott: ${who}, ${fmtWeekRange(d.week_start)} heti kör.`, '/#/beer', 'beer')
      reload()
    } catch (e) {
      toast((e as Error).message, { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  const owed = data ? openRounds(data.debts) : new Map<string, number>()
  const status = data ? weekStatus(members.map((m) => m.id), data.plans, data.week) : []
  const total = new Map<string, number>()
  for (const d of data?.debts ?? []) if (d.status !== 'excused') total.set(d.member_id, (total.get(d.member_id) ?? 0) + d.rounds)
  const ranking = [...members].sort((a, b) => (owed.get(b.id) ?? 0) - (owed.get(a.id) ?? 0) || (total.get(b.id) ?? 0) - (total.get(a.id) ?? 0))
  const next = ranking.find((m) => (owed.get(m.id) ?? 0) > 0)

  return (
    <>
      <Header back title="Sörszámláló" />
      <div className="space-y-3 p-3">
        {err && <p className="text-red-400">{err}</p>}
        {data === undefined && !err && <p className="text-zinc-500">Betöltés…</p>}
        {data === null && (
          <div className="card border-amber-500/40 text-sm">A sörszámlálóhoz futtasd le a <b>009_beer_notify.sql</b>-t a Supabase SQL Editorban.</div>
        )}
        {data && (
          <>
            <section className="card space-y-3">
              <div className="flex items-center gap-2">
                <Beer size={20} className="text-amber-300" strokeWidth={1.75} />
                <h2 className="flex-1 font-semibold">{next ? `Legközelebb ${next.name} fizet` : 'Senki nem tartozik'}</h2>
              </div>
              <ul className="divide-y divide-line">
                {ranking.map((m) => {
                  const s = status.find((x) => x.memberId === m.id)!
                  return (
                    <li key={m.id} className="flex items-center gap-2 py-2 text-sm">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m.color }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{m.name}</span>
                        <span className="block text-xs text-zinc-500">
                          {s.planned ? `Ezen a héten ${s.done}/${s.planned}${s.missing ? `, még ${s.missing} hiányzik` : ', megvan'}` : 'Nincs aktív heti terve'}
                          {total.get(m.id) ? ` · összesen ${total.get(m.id)} kör` : ''}
                        </span>
                      </span>
                      <Mugs n={owed.get(m.id) ?? 0} />
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className="space-y-1.5">
              <h3 className="label px-1">Előzmények</h3>
              {data.debts.length === 0 && <p className="px-1 text-sm text-zinc-500">Még nincs bejegyzés. Az első hét lezárása után (hétfő reggel) jelenik meg itt, ha valakinek elmaradt edzése.</p>}
              <ul className="card divide-y divide-line p-0">
                {data.debts.map((d) => {
                  const m = memberById(d.member_id)
                  return (
                    <li key={d.id} className="space-y-2 px-4 py-3">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m?.color }} />
                        <span className="min-w-0 flex-1">
                          <span className="block"><b className="font-semibold">{m?.name}</b> · {d.rounds} kör</span>
                          <span className="block text-xs text-zinc-500">{fmtWeekRange(d.week_start)} · {d.done}/{d.planned} edzés</span>
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-xs ${d.status === 'open' ? 'border-amber-400/40 text-amber-300' : d.status === 'paid' ? 'border-accent/40 text-accent' : 'border-line-2 text-zinc-400'}`}>{STATUS_LABEL[d.status]}</span>
                      </div>
                      {d.status === 'open' ? (
                        <div className="flex gap-2">
                          <button className="chip flex items-center gap-1" disabled={busy === d.id} onClick={() => settle(d, 'paid')}><Check size={14} /> Kifizette</button>
                          <button className="chip flex items-center gap-1" disabled={busy === d.id} onClick={async () => { if (await confirmDialog(`Felmentés a kör alól: ${m?.name}`, { body: 'Például ha beteg volt. A kör ezzel elmarad.', ok: 'Felmentés' })) void settle(d, 'excused') }}><ShieldCheck size={14} /> Felmentés</button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-zinc-500">
                          <span className="flex-1">{memberById(d.settled_by ?? '')?.name ?? ''}{d.settled_at ? ` · ${fmtDateTime(d.settled_at)}` : ''}</span>
                          <button className="flex items-center gap-1 text-zinc-400" disabled={busy === d.id} onClick={() => settle(d, 'open')}><RotateCcw size={12} /> Visszavonás</button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          </>
        )}
        <p className="text-xs leading-relaxed text-zinc-500">
          Szabály: a hét végén aki kevesebbet edzett, mint amennyit az aktív heti terve előír, annyi kört fizet, ahány edzés hiányzik.
          Mindegy, melyik napon edzel, a heti darabszám számít; a terv létrehozása előtti napok nem számítanak. A tartozást hétfő reggel
          az app írja be. Bárki jelölheti kifizetettnek, vagy felmentheti a másikat (pl. betegség, utazás).
        </p>
      </div>
    </>
  )
}
