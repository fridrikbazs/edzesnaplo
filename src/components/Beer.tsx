import { confirmDialog, toast } from './Dialogs'
import { AlertTriangle, Beer, Check, ChevronRight, Crown, RotateCcw, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchBeer, fmtWeekRange, openRounds, settleDebt, weekStatus, type BeerData } from '../lib/beer'
import { fmtDateTime } from '../lib/format'
import { notify } from '../lib/push'
import { useApp } from '../lib/store'
import type { BeerDebt, Member } from '../lib/types'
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

/**
 * Rangsor: elöl a legtöbb nyitott körrel tartozó (ő fizeti a következőt), holtversenynél akinél régebbi a tartozás,
 * utána aki a héten a legtöbb edzéssel van lemaradva (ha most zárulna a hét, ő kerülne sorra), végül az összes eddigi kör.
 */
function rankBeer(members: Member[], data: BeerData) {
  const owed = openRounds(data.debts)
  const status = weekStatus(members.map((m) => m.id), data.plans, data.week)
  const oldest = new Map<string, string>()
  for (const d of data.debts) if (d.status === 'open' && (!oldest.get(d.member_id) || d.week_start < oldest.get(d.member_id)!)) oldest.set(d.member_id, d.week_start)
  const total = new Map<string, number>()
  const paid = new Map<string, number>()
  for (const d of data.debts) {
    if (d.status !== 'excused') total.set(d.member_id, (total.get(d.member_id) ?? 0) + d.rounds)
    if (d.status === 'paid') paid.set(d.member_id, (paid.get(d.member_id) ?? 0) + d.rounds)
  }
  const st = (id: string) => status.find((x) => x.memberId === id)!
  const ranking = [...members].sort((a, b) => (owed.get(b.id) ?? 0) - (owed.get(a.id) ?? 0)
    || (oldest.get(a.id) ?? '9999').localeCompare(oldest.get(b.id) ?? '9999')
    || st(b.id).missing - st(a.id).missing
    || (total.get(b.id) ?? 0) - (total.get(a.id) ?? 0))
  const next = ranking.find((m) => (owed.get(m.id) ?? 0) > 0) ?? null
  // ha most zárulna a hét: akinél a legtöbb hiányzik a tervből
  const risk = [...members].filter((m) => st(m.id).missing > 0).sort((a, b) => st(b.id).missing - st(a.id).missing)
  const king = [...members].filter((m) => (paid.get(m.id) ?? 0) > 0).sort((a, b) => (paid.get(b.id) ?? 0) - (paid.get(a.id) ?? 0))[0] ?? null
  return { owed, status, st, total, paid, oldest, ranking, next, risk, king }
}

/** Egysoros sörállás a Főoldal heti állása alá. */
export function BeerLine({ data }: { data: BeerData }) {
  const { members } = useApp()
  const { owed, status, next } = rankBeer(members, data)
  if (!status.some((s) => s.planned) && !owed.size) return null
  return (
    <Link to="/beer" className="flex items-center gap-2.5 border-t border-line px-4 py-3 text-sm active:bg-white/5">
      <Beer size={18} className="shrink-0 text-amber-300" strokeWidth={1.75} />
      <span className="flex-1 text-zinc-300">
        {next ? <>A következő kört <b className="font-semibold text-amber-300">{next.name}</b> fizeti ({owed.get(next.id)} kör)</> : 'Senki nem tartozik sörrel'}
      </span>
      <ChevronRight size={17} className="shrink-0 text-zinc-600" />
    </Link>
  )
}

/** A lap teteje: ki fizeti a következő kört, és ki kerülne sorra, ha most zárulna a hét. */
function NextPayer({ r }: { r: ReturnType<typeof rankBeer> }) {
  const n = r.next ? r.owed.get(r.next.id) ?? 0 : 0
  return (
    <section className="relative overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-br from-amber-500/20 via-amber-400/[0.06] to-transparent p-4">
      <div className="pointer-events-none absolute -right-3 -top-3 text-7xl opacity-20" aria-hidden>🍺</div>
      <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">A következő kört fizeti</div>
      {r.next ? (
        <>
          <div className="mt-1 flex items-center gap-2">
            <span className="h-3 w-3 rounded-full" style={{ background: r.next.color }} />
            <span className="text-3xl font-black">{r.next.name}</span>
          </div>
          <div className="mt-1 text-sm text-zinc-300">{n} kör tartozás{r.oldest.get(r.next.id) ? ` · a legrégebbi: ${fmtWeekRange(r.oldest.get(r.next.id)!)}` : ''}</div>
        </>
      ) : (
        <>
          <div className="mt-1 text-3xl font-black">Senki 🎉</div>
          <div className="mt-1 text-sm text-zinc-300">Mindenki tiszta. Így tovább!</div>
        </>
      )}
      {r.risk.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-black/30 px-3 py-2 text-xs text-zinc-300">
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-300" />
          <span>A heti tervből még hiányzik: {r.risk.map((m) => `${m.name} ${r.st(m.id).missing}`).join(', ')} edzés. Ami vasárnap éjfélig nem jön össze, az kör a következő listára.</span>
        </div>
      )}
    </section>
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

  const r = data ? rankBeer(members, data) : null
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
            <NextPayer r={r!} />

            <section className="card space-y-2">
              <h2 className="label flex items-center gap-1.5"><Beer size={13} /> Rangsor</h2>
              <ol className="space-y-1.5">
                {r!.ranking.map((m, i) => {
                  const s = r!.st(m.id)
                  const n = r!.owed.get(m.id) ?? 0
                  const first = r!.next?.id === m.id
                  return (
                    <li key={m.id} className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${first ? 'border-amber-400/50 bg-amber-400/[0.07]' : 'border-line bg-panel-2'}`}>
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${first ? 'bg-amber-400 text-black' : n ? 'bg-amber-400/15 text-amber-300' : 'bg-white/5 text-zinc-500'}`}>{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: m.color }} />
                          <span className="truncate">{m.name}</span>
                          {r!.king?.id === m.id && <Crown size={13} className="shrink-0 text-amber-300" aria-label="Sörkirály: ő fizetett a legtöbbet" />}
                        </span>
                        <span className="block text-xs text-zinc-500">
                          {s.planned ? `Héten ${s.done}/${s.planned}${s.missing ? ` · ${s.missing} hiányzik` : ' · megvan ✓'}` : 'Nincs heti terve'}
                          {r!.total.get(m.id) ? ` · eddig ${r!.total.get(m.id)} kör` : ''}
                        </span>
                      </span>
                      <span className="flex flex-col items-end">
                        <Mugs n={n} />
                        {n > 0 && <span className="text-[10px] text-zinc-500">{n} kör tartozás</span>}
                      </span>
                    </li>
                  )
                })}
              </ol>
              {r!.king && <p className="flex items-center gap-1.5 text-xs text-zinc-500"><Crown size={12} className="text-amber-300" /> Sörkirály: {r!.king.name}, ő fizetett eddig a legtöbbet ({r!.paid.get(r!.king.id)} kör).</p>}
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
