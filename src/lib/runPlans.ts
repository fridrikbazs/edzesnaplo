/**
 * Futóiskolák: hétről hétre felépített futótervek. A haladást a rögzített futásokból számoljuk
 * (hány futás volt a terv adott hetében), így nincs külön pipálgatás.
 */
export type RunKind = 'walkrun' | 'easy' | 'interval' | 'tempo' | 'long' | 'race'
export interface RunSession { kind: RunKind; text: string; km?: number; min?: number }
export interface RunWeek { focus: string; runs: RunSession[] }
export interface RunPlan {
  id: string
  name: string
  level: 'kezdő' | 'középhaladó' | 'haladó'
  goal: string
  perWeek: number
  summary: string
  who: string
  tips: string[]
  weeks: RunWeek[]
}

export const KIND_LABEL: Record<RunKind, string> = {
  walkrun: 'Futás-séta', easy: 'Könnyű', interval: 'Intervall', tempo: 'Tempó', long: 'Hosszú', race: 'Cél',
}
export const KIND_STYLE: Record<RunKind, string> = {
  walkrun: 'text-sky-300 border-sky-400/40',
  easy: 'text-accent border-accent/40',
  interval: 'text-red-300 border-red-400/40',
  tempo: 'text-amber-300 border-amber-400/40',
  long: 'text-violet-300 border-violet-400/40',
  race: 'text-black bg-accent border-accent',
}

const WU = '5 perc séta bemelegítés'
const CD = '5 perc séta levezetés'
const wr = (reps: number, run: string, walk: string, total: number): RunSession =>
  ({ kind: 'walkrun', text: `${WU}, ${reps}× (${run} futás + ${walk} séta), ${CD}`, min: total })
const cont = (min: number): RunSession => ({ kind: 'easy', text: `${WU}, ${min} perc folyamatos, beszélgetős tempójú futás, ${CD}`, min: min + 10 })
const easy = (km: number, extra = ''): RunSession => ({ kind: 'easy', text: `${km} km könnyű futás (beszélgetős tempó)${extra}`, km })
const long = (km: number): RunSession => ({ kind: 'long', text: `${km} km hosszú, lassú futás – a tempó másodlagos, a táv a lényeg`, km })
const hu = (n: number) => n.toLocaleString('hu-HU')
const tempo = (km: number, tkm: number): RunSession => ({ kind: 'tempo', text: `${km} km: 2 km könnyű, ${hu(tkm)} km „kényelmesen nehéz” tempó, a maradék levezetés`, km })
const interval = (reps: number, dist: string, rest: string, km: number): RunSession =>
  ({ kind: 'interval', text: `2 km bemelegítés, ${reps}× ${dist} gyors (5 km-es versenytempó körül), közte ${rest} kocogás, 1–2 km levezetés`, km })

export const RUN_PLANS: RunPlan[] = [
  {
    id: 'c25k',
    name: 'Kanapéról 5 km-re',
    level: 'kezdő',
    goal: '30 perc / 5 km folyamatos futás',
    perWeek: 3,
    summary: '8 hét, heti 3 alkalom. Séta és futás váltakozik, a futó szakaszok hétről hétre nőnek, a végén 30 percet futsz megállás nélkül.',
    who: 'Teljesen kezdőknek, vagy hosszú kihagyás után.',
    tips: [
      'Lassan fuss! Ha nem tudsz közben beszélni, túl gyors.',
      'Két futás között legyen legalább egy pihenőnap.',
      'Ha egy hét nagyon nehéz volt, ismételd meg nyugodtan.',
    ],
    weeks: [
      { focus: 'Ismerkedés', runs: [wr(8, '1 perc', '1,5 perc', 30), wr(8, '1 perc', '1,5 perc', 30), wr(8, '1 perc', '1,5 perc', 30)] },
      { focus: 'Hosszabb szakaszok', runs: [wr(6, '1,5 perc', '2 perc', 31), wr(6, '2 perc', '2 perc', 34), wr(6, '2 perc', '2 perc', 34)] },
      { focus: '3 perces futások', runs: [wr(5, '3 perc', '1,5 perc', 33), wr(5, '3 perc', '1,5 perc', 33), wr(4, '4 perc', '1,5 perc', 32)] },
      { focus: '5 perc egyben', runs: [wr(4, '5 perc', '2 perc', 38), wr(4, '5 perc', '2 perc', 38), wr(3, '6 perc', '2 perc', 34)] },
      { focus: 'Már 8 perc', runs: [wr(3, '8 perc', '2 perc', 40), wr(2, '10 perc', '2 perc', 34), cont(15)] },
      { focus: 'Folyamatos futás felé', runs: [wr(2, '12 perc', '2 perc', 38), cont(18), cont(20)] },
      { focus: '25 perc megállás nélkül', runs: [cont(22), cont(25), cont(25)] },
      { focus: 'Cél: 30 perc / 5 km', runs: [cont(28), cont(28), { kind: 'race', text: `${WU}, 30 perc vagy 5 km folyamatos futás – az első 5 km-ed!`, km: 5, min: 40 }] },
    ],
  },
  {
    id: '5k-faster',
    name: '5 km gyorsabban',
    level: 'középhaladó',
    goal: 'Jobb 5 km-es idő',
    perWeek: 3,
    summary: '6 hét, heti 3 futás: egy intervall, egy tempó és egy könnyű/hosszabb. A végén időre futott 5 km.',
    who: 'Annak, aki már kényelmesen lefut 5 km-t, és gyorsulni szeretne.',
    tips: [
      'Az intervallt ne az első ismétlésen fusd a leggyorsabban: egyenletesség a cél.',
      'A könnyű futás tényleg legyen könnyű, ettől lesz erőd a gyors napokra.',
    ],
    weeks: [
      { focus: 'Alapozás', runs: [interval(6, '400 m', '200 m', 6), tempo(5, 1.5), easy(6)] },
      { focus: 'Hosszabb ismétlések', runs: [interval(5, '600 m', '300 m', 7), tempo(6, 2), easy(7)] },
      { focus: 'Tempó erősítés', runs: [interval(4, '800 m', '400 m', 7), tempo(6, 2.5), easy(7)] },
      { focus: 'Csúcshét', runs: [interval(5, '800 m', '400 m', 8), tempo(7, 3), easy(8)] },
      { focus: 'Élesítés', runs: [interval(6, '400 m', '200 m', 6), tempo(6, 2), easy(6)] },
      { focus: 'Pihentetés és cél', runs: [interval(4, '300 m', '200 m', 5), easy(4, ', a végén 4× 20 mp gyorsítás'), { kind: 'race', text: '5 km időre (előtte 1–2 km kocogás bemelegítés)', km: 5 }] },
    ],
  },
  {
    id: '10k',
    name: '10 km-es terv',
    level: 'középhaladó',
    goal: '10 km lefutása (vagy jobb idő)',
    perWeek: 3,
    summary: '8 hét, heti 3 futás. A hosszú futás 6-ról 12 km-re nő, mellette egy minőségi (tempó vagy intervall) és egy könnyű nap.',
    who: 'Ha az 5 km már megy, és jöhet a következő cél.',
    tips: [
      'Hetente legfeljebb kb. 10%-kal növeld az összes km-t.',
      'A hosszú futás tempója legyen 30–60 mp/km-rel lassabb a 10 km-es célodnál.',
      'A 4. hét könnyebb: ilyenkor épül be a fejlődés.',
    ],
    weeks: [
      { focus: 'Alapozás', runs: [easy(4), tempo(5, 1.5), long(6)] },
      { focus: 'Táv növelése', runs: [easy(5), interval(5, '400 m', '200 m', 6), long(7)] },
      { focus: 'Tempó', runs: [easy(5), tempo(6, 2.5), long(8)] },
      { focus: 'Könnyebb hét', runs: [easy(4), interval(4, '600 m', '300 m', 5), long(6)] },
      { focus: 'Építés', runs: [easy(5), tempo(7, 3), long(9)] },
      { focus: 'Csúcs 1', runs: [easy(6), interval(5, '1 km', '400 m', 9), long(11)] },
      { focus: 'Csúcs 2', runs: [easy(6), tempo(8, 4), long(12)] },
      { focus: 'Pihentetés és cél', runs: [easy(5), easy(3, ', a végén 4× 20 mp gyorsítás'), { kind: 'race', text: '10 km – egyenletes tempóban, az utolsó 2 km-en lehet gyorsítani', km: 10 }] },
    ],
  },
  {
    id: 'half',
    name: 'Félmaraton',
    level: 'haladó',
    goal: '21,1 km',
    perWeek: 4,
    summary: '12 hét, heti 4 futás. A hosszú futás 10-ről 19 km-re nő, minden 4. hét könnyebb, a végén 2 hét pihentetés.',
    who: 'Ha a 10 km már kényelmesen megy, és heti 4 alkalom belefér.',
    tips: [
      'A hosszú futáson gyakorold a frissítést (víz, gél), ahogy a versenyen is lesz.',
      'Az utolsó 2 hétben csökken a táv, de az intenzitás marad: ettől leszel friss.',
      'Fájdalomra (nem fáradtságra) mindig állj meg.',
    ],
    weeks: [
      { focus: 'Alapozás', runs: [easy(5), tempo(6, 2), easy(5), long(10)] },
      { focus: 'Alapozás', runs: [easy(5), interval(5, '600 m', '300 m', 7), easy(5), long(11)] },
      { focus: 'Építés', runs: [easy(6), tempo(7, 3), easy(5), long(12)] },
      { focus: 'Könnyebb hét', runs: [easy(5), interval(4, '800 m', '400 m', 7), easy(4), long(10)] },
      { focus: 'Építés', runs: [easy(6), tempo(8, 4), easy(6), long(14)] },
      { focus: 'Építés', runs: [easy(6), interval(5, '1 km', '400 m', 9), easy(6), long(15)] },
      { focus: 'Építés', runs: [easy(7), tempo(9, 5), easy(6), long(16)] },
      { focus: 'Könnyebb hét', runs: [easy(5), interval(4, '1 km', '400 m', 8), easy(5), long(12)] },
      { focus: 'Csúcs', runs: [easy(7), tempo(10, 6), easy(6), long(18)] },
      { focus: 'Csúcs', runs: [easy(7), interval(6, '1 km', '400 m', 10), easy(6), long(19)] },
      { focus: 'Pihentetés', runs: [easy(6), tempo(8, 4), easy(5), long(12)] },
      { focus: 'Verseny hét', runs: [easy(5), easy(4, ', 4× 1 perc félmaratoni tempó'), easy(3), { kind: 'race', text: 'Félmaraton (21,1 km) – az első 5 km-t fogd vissza!', km: 21.1 }] },
    ],
  },
]

export interface ActiveRunPlan { id: string; start: string; weekdays?: number[] }

const DAY = 864e5
/** A terv hanyadik hetében vagyunk (0-tól), a kezdő hét hétfőjétől számolva. */
export function weekIndex(start: string, now = new Date()) {
  return Math.floor((now.getTime() - Date.parse(`${start}T00:00:00`)) / (7 * DAY))
}
export const weekStartOf = (start: string, i: number) => new Date(Date.parse(`${start}T00:00:00`) + i * 7 * DAY)
