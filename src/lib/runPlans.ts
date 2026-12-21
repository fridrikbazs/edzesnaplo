/**
 * Futóiskolák: hétről hétre felépített futótervek. A haladást a rögzített futásokból számoljuk
 * (hány futás volt a terv adott hetében), így nincs külön pipálgatás.
 */
export type RunKind = 'walkrun' | 'easy' | 'interval' | 'tempo' | 'long' | 'race' | 'fartlek' | 'hill'
export interface RunSession { kind: RunKind; text: string; km?: number; min?: number }
export interface RunWeek { focus: string; runs: RunSession[] }
export interface RunPlan {
  id: string
  name: string
  level: 'kezdő' | 'középhaladó' | 'haladó'
  goal: string
  /** rövid címke a listában (pl. pulzus alapú) */
  tag?: string
  perWeek: number
  summary: string
  who: string
  tips: string[]
  weeks: RunWeek[]
}

export const KIND_LABEL: Record<RunKind, string> = {
  walkrun: 'Futás-séta', easy: 'Könnyű', interval: 'Intervall', tempo: 'Tempó', long: 'Hosszú', race: 'Cél', fartlek: 'Fartlek', hill: 'Domb',
}
export const KIND_STYLE: Record<RunKind, string> = {
  walkrun: 'text-sky-300 border-sky-400/40',
  easy: 'text-accent border-accent/40',
  interval: 'text-red-300 border-red-400/40',
  tempo: 'text-amber-300 border-amber-400/40',
  long: 'text-violet-300 border-violet-400/40',
  race: 'text-black bg-accent border-accent',
  fartlek: 'text-pink-300 border-pink-400/40',
  hill: 'text-orange-300 border-orange-400/40',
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

const z2 = (min: number, extra = ''): RunSession => ({ kind: 'easy', text: `${min} perc nagyon könnyű futás 2-es zónában (orrlégzés vagy beszélgetés megy, kb. a max. pulzus 60–70%-a)${extra}`, min })
const fart = (text: string, km: number): RunSession => ({ kind: 'fartlek', text: `10 perc kocogás, ${text}, 10 perc levezetés`, km })
const hill = (reps: number, sec: number, km: number): RunSession =>
  ({ kind: 'hill', text: `2 km bemelegítés, ${reps}× ${sec} mp erős futás felfelé (5–8%-os emelkedő), lefelé sétálva/kocogva vissza, 1–2 km levezetés`, km })
const strides = ', a végén 4–6× 20 mp gyorsítás'

const ALL_RUN_PLANS: RunPlan[] = [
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
  {
    id: 'comeback',
    name: 'Visszatérés kihagyás után',
    level: 'kezdő',
    goal: 'Újra 30 perc könnyű futás, sérülés nélkül',
    tag: '4 hét',
    perWeek: 3,
    summary: '4 hét, heti 3 alkalom. Ha korábban futottál, de hetekig-hónapokig kimaradt: futás-séta váltással indul, és gyorsan visszavezet a folyamatos futáshoz.',
    who: 'Ha már futottál korábban, de legalább 3–4 hét kimaradt (sérülés, betegség, tél).',
    tips: [
      'Az izmok gyorsabban visszajönnek, mint az inak és ízületek: ne siess, akkor sem, ha könnyűnek érzed.',
      'Ha bármi fáj (nem fáradtság, hanem fájdalom), ismételd az előző hetet.',
    ],
    weeks: [
      { focus: 'Visszarázódás', runs: [wr(6, '3 perc', '1 perc', 34), wr(6, '3 perc', '1 perc', 34), wr(5, '4 perc', '1 perc', 35)] },
      { focus: 'Hosszabb futó szakaszok', runs: [wr(4, '6 perc', '1 perc', 38), wr(3, '8 perc', '1 perc', 37), cont(20)] },
      { focus: 'Folyamatos futás', runs: [cont(22), cont(25), cont(25)] },
      { focus: '30 perc egyben', runs: [cont(25), cont(28), cont(30)] },
    ],
  },
  {
    id: 'base-z2',
    name: 'Alapállóképesség (2-es zóna)',
    level: 'kezdő',
    goal: 'Erős aerob alap, könnyebb futás',
    tag: 'pulzus alapú',
    perWeek: 3,
    summary: '6 hét lassú, alacsony pulzusú futás. Az idő nő hétről hétre, a tempó nem számít. Ettől lesz később minden futás könnyebb, és ez a legjobb alap minden más tervhez.',
    who: 'Bárkinek, aki már tud 20–25 percet futni, és tartósabb szeretne lenni. Akkor a leghasznosabb, ha a pulzusodat is rögzíted (óra vagy mellpánt).',
    tips: [
      'A 2-es zóna nagyjából a max. pulzusod 60–70%-a. Ha nem tudod a maxodat: 208 − 0,7 × életkor jó becslés (az app is ezzel számol).',
      'Eleinte meglepően lassú lesz, akár sétálnod is kell emelkedőn. Ez így jó: 4–6 hét alatt ugyanazon a pulzuson gyorsabb leszel.',
      'Rögzítsd az átlagpulzust a futásnál: az app megmutatja, melyik zónában voltál.',
    ],
    weeks: [
      { focus: 'Lassan, de rendszeresen', runs: [z2(25), z2(25), z2(35)] },
      { focus: 'Kicsit hosszabban', runs: [z2(30), z2(30), z2(40)] },
      { focus: 'Építés', runs: [z2(30), z2(35), z2(45)] },
      { focus: 'Könnyebb hét', runs: [z2(25), z2(30), z2(35)] },
      { focus: 'Hosszabb futás', runs: [z2(35), z2(35, strides), z2(50)] },
      { focus: 'Egy óra könnyedén', runs: [z2(35), z2(40, strides), z2(60)] },
    ],
  },
  {
    id: 'fartlek',
    name: 'Fartlek – játékos tempóváltás',
    level: 'középhaladó',
    goal: 'Gyorsabb tempó, kevesebb monotonitás',
    tag: 'tempóváltás',
    perWeek: 3,
    summary: '6 hét, heti egy fartlek (svéd „sebességjáték”: gyors és lassú szakaszok váltakoznak pálya nélkül), egy könnyű és egy hosszabb futás.',
    who: 'Ha már kényelmesen megy 5–6 km, és változatosságot, gyorsulást szeretnél pálya és stopper nélkül.',
    tips: [
      'A gyors szakasz „erős, de kontrollált” legyen (kb. 5–10 km-es versenytempó), nem sprint.',
      'A kocogós szakaszban ne állj meg: a lényeg, hogy futás közben pihenj.',
      'Utcán is lehet: gyorsíts egy lámpáig, egy fáig, egy kanyarig.',
    ],
    weeks: [
      { focus: 'Ismerkedés', runs: [fart('6× (1 perc gyors + 2 perc kocogás)', 6), easy(5), long(7)] },
      { focus: 'Több ismétlés', runs: [fart('8× (1 perc gyors + 1,5 perc kocogás)', 7), easy(5), long(8)] },
      { focus: 'Piramis', runs: [fart('piramis: 1–2–3–2–1 perc gyors, közte fele annyi kocogás', 7), easy(6, strides), long(8)] },
      { focus: 'Szabad játék', runs: [fart('20 percen át szabadon: gyorsíts, amikor kedved van (pl. egy lámpáig), és kocogj, amíg kifújod magad', 7), easy(5), long(7)] },
      { focus: 'Hosszabb gyors szakaszok', runs: [fart('5× (2 perc gyors + 1 perc kocogás)', 8), easy(6), long(9)] },
      { focus: 'Csúcs', runs: [fart('4× (3 perc gyors + 1,5 perc kocogás), utána 4× 30 mp nagyon gyors', 8), easy(6, strides), long(10)] },
    ],
  },
  {
    id: 'hills',
    name: 'Dombfutás – láberő',
    level: 'középhaladó',
    goal: 'Erősebb láb, jobb futótechnika',
    tag: '4 hetes blokk',
    perWeek: 3,
    summary: '4 hetes blokk heti egy dombfutással. Az emelkedő erőedzés futás közben: erősíti a vádlit, a farizmot, és javítja a lépést, kisebb terheléssel, mint a sík sprint.',
    who: 'Ha a 10 km már megy, és erősebb, gazdaságosabb futást szeretnél, vagy dombos versenyre készülsz.',
    tips: [
      'Felfelé rövid, gyors lépések, előredöntött test (bokától, nem derékból), aktív karmunka.',
      'Lefelé lassan gyere vissza: ez a pihenő, és itt kímélheted a térdet.',
      'Egy 5–8%-os, 100–200 m-es emelkedő ideális (felüljáró, töltés is jó).',
    ],
    weeks: [
      { focus: 'Rövid emelkedők', runs: [hill(6, 30, 6), easy(5), long(8)] },
      { focus: 'Több ismétlés', runs: [hill(8, 30, 7), easy(6), long(9)] },
      { focus: 'Hosszabb emelkedők', runs: [hill(6, 60, 7), easy(6, strides), long(10)] },
      { focus: 'Csúcs', runs: [hill(8, 60, 8), easy(5), long(10)] },
    ],
  },
  {
    id: 'long-build',
    name: 'Hosszú táv növelése',
    level: 'középhaladó',
    goal: 'Heti hosszú futás 8-ról 16 km-re',
    tag: '8 → 16 km',
    perWeek: 3,
    summary: '10 hét, heti 3 futás. A hosszú futás fokozatosan, kb. 10%-kal nő hetente, minden 4. hét könnyebb. Félmaraton vagy hosszabb túrafutás előtt ideális.',
    who: 'Ha a 10 km megy, és hosszabb távokra készülnél, de még nincs konkrét versenyed.',
    tips: [
      'A hosszú futás tempója legyen lassú: tudj közben beszélgetni. A táv a lényeg, nem az idő.',
      '60–75 percnél hosszabb futáson vigyél vizet, 90 perc felett szénhidrátot is (gél, datolya).',
      'A könnyű hét nem visszalépés: ilyenkor erősödsz meg.',
    ],
    weeks: [
      { focus: 'Kiindulás', runs: [easy(5), easy(5, strides), long(8)] },
      { focus: 'Építés', runs: [easy(5), easy(6, strides), long(9)] },
      { focus: 'Építés', runs: [easy(6), tempo(6, 2), long(10)] },
      { focus: 'Könnyebb hét', runs: [easy(5), easy(5, strides), long(8)] },
      { focus: 'Építés', runs: [easy(6), easy(6, strides), long(11)] },
      { focus: 'Építés', runs: [easy(6), tempo(7, 3), long(12)] },
      { focus: 'Építés', runs: [easy(6), easy(7, strides), long(13)] },
      { focus: 'Könnyebb hét', runs: [easy(5), tempo(6, 2), long(10)] },
      { focus: 'Csúcs', runs: [easy(6), easy(7, strides), long(15)] },
      { focus: 'Cél: 16 km', runs: [easy(6), easy(5, strides), { kind: 'race', text: '16 km hosszú futás nyugodt tempóban – megvan az alap a félmaratonhoz!', km: 16 }] },
    ],
  },
  {
    id: '10k-faster',
    name: '10 km gyorsabban',
    level: 'haladó',
    goal: 'Új 10 km-es egyéni csúcs',
    perWeek: 4,
    summary: '8 hét, heti 4 futás: intervall, tempó, könnyű és hosszú. Hosszabb ismétlések, mint az 5 km-es tervben, és hosszabb tempószakaszok.',
    who: 'Ha a 10 km már rendszeresen megy, és gyorsítani szeretnél (pl. 55 perc alá, 50 perc alá).',
    tips: [
      'Az intervall tempója a 10 km-es célidőnél kicsit gyorsabb, a tempófutásé kicsit lassabb legyen.',
      'A két minőségi nap (intervall, tempó) közt legyen egy könnyű nap.',
    ],
    weeks: [
      { focus: 'Alapozás', runs: [interval(6, '800 m', '400 m', 9), easy(6), tempo(8, 3), long(12)] },
      { focus: 'Építés', runs: [interval(5, '1 km', '400 m', 9), easy(6, strides), tempo(8, 4), long(13)] },
      { focus: 'Építés', runs: [interval(4, '1,5 km', '600 m', 10), easy(7), tempo(9, 5), long(14)] },
      { focus: 'Könnyebb hét', runs: [interval(6, '600 m', '300 m', 8), easy(6), tempo(7, 3), long(11)] },
      { focus: 'Csúcs', runs: [interval(6, '1 km', '400 m', 11), easy(7, strides), tempo(10, 6), long(15)] },
      { focus: 'Csúcs', runs: [interval(3, '2 km', '800 m', 11), easy(7), tempo(10, 6), long(16)] },
      { focus: 'Élesítés', runs: [interval(8, '400 m', '200 m', 8), easy(6, strides), tempo(8, 4), long(12)] },
      { focus: 'Pihentetés és cél', runs: [interval(4, '600 m', '300 m', 7), easy(5), easy(4, strides), { kind: 'race', text: '10 km időre – az első 3 km-t kicsit visszafogva, utána a célidő tempójában', km: 10 }] },
    ],
  },
  {
    id: 'marathon',
    name: 'Maraton',
    level: 'haladó',
    goal: '42,2 km',
    tag: '16 hét',
    perWeek: 4,
    summary: '16 hét, heti 4 futás. A hosszú futás 16-ról 32 km-re nő, mellette maratoni tempójú szakaszok és egy minőségi nap. Minden 4. hét könnyebb, a végén 3 hét pihentetés.',
    who: 'Ha legalább egy félmaraton megvan, és heti 4 futás (40–60 km) belefér.',
    tips: [
      'A hosszú futásokon gyakorold a versenyfrissítést: 30–45 percenként gél vagy ital.',
      'A maratoni tempó (MT) az a tempó, amit 42 km-en tartani tudsz: kezdetben inkább lassabb.',
      'A 3 hetes pihentetésben a táv csökken, de pár rövid gyors szakasz marad, hogy friss legyél.',
    ],
    weeks: [
      { focus: 'Alapozás', runs: [easy(8), tempo(10, 4), easy(6), long(16)] },
      { focus: 'Alapozás', runs: [easy(8), interval(6, '1 km', '400 m', 11), easy(6), long(18)] },
      { focus: 'Építés', runs: [easy(9), tempo(11, 5), easy(7), long(20)] },
      { focus: 'Könnyebb hét', runs: [easy(7), interval(5, '1 km', '400 m', 10), easy(6), long(16)] },
      { focus: 'Építés', runs: [easy(9), { kind: 'tempo', text: '14 km: 3 km könnyű, 8 km maratoni tempó (MT), 3 km levezetés', km: 14 }, easy(7), long(22)] },
      { focus: 'Építés', runs: [easy(10), interval(5, '1,5 km', '600 m', 12), easy(7), long(24)] },
      { focus: 'Építés', runs: [easy(10), { kind: 'tempo', text: '16 km: 3 km könnyű, 10 km MT, 3 km levezetés', km: 16 }, easy(8), long(26)] },
      { focus: 'Könnyebb hét', runs: [easy(8), tempo(10, 5), easy(6), long(18)] },
      { focus: 'Csúcs blokk', runs: [easy(10), interval(4, '2 km', '800 m', 13), easy(8), long(28)] },
      { focus: 'Csúcs blokk', runs: [easy(10), { kind: 'tempo', text: '18 km: 3 km könnyű, 12 km MT, 3 km levezetés', km: 18 }, easy(8), long(30)] },
      { focus: 'Csúcs blokk', runs: [easy(10), interval(5, '2 km', '800 m', 15), easy(8), { kind: 'long', text: '24 km, az utolsó 8 km maratoni tempóban', km: 24 }] },
      { focus: 'Könnyebb hét', runs: [easy(8), tempo(10, 5), easy(6), long(20)] },
      { focus: 'Utolsó hosszú', runs: [easy(10), { kind: 'tempo', text: '16 km: 3 km könnyű, 10 km MT, 3 km levezetés', km: 16 }, easy(8), long(32)] },
      { focus: 'Pihentetés 1', runs: [easy(8), interval(5, '1 km', '400 m', 10), easy(6), long(22)] },
      { focus: 'Pihentetés 2', runs: [easy(7), { kind: 'tempo', text: '10 km: 2 km könnyű, 6 km MT, 2 km levezetés', km: 10 }, easy(5), long(14)] },
      { focus: 'Verseny hét', runs: [easy(6), easy(5, ', benne 3× 1 km maratoni tempó'), easy(3, strides), { kind: 'race', text: 'Maraton (42,2 km) – az első felét fogd vissza, a második felében dől el!', km: 42.2 }] },
    ],
  },
]

const ORDER = ['kezdő', 'középhaladó', 'haladó']
/** Összes futóterv szint szerint (szinten belül a megadás sorrendjében). */
export const RUN_PLANS: RunPlan[] = ALL_RUN_PLANS.map((p, i) => ({ p, i }))
  .sort((a, b) => ORDER.indexOf(a.p.level) - ORDER.indexOf(b.p.level) || a.i - b.i).map((x) => x.p)

export interface ActiveRunPlan { id: string; start: string; weekdays?: number[] }

const DAY = 864e5
/** A terv hanyadik hetében vagyunk (0-tól), a kezdő hét hétfőjétől számolva. */
export function weekIndex(start: string, now = new Date()) {
  return Math.floor((now.getTime() - Date.parse(`${start}T00:00:00`)) / (7 * DAY))
}
export const weekStartOf = (start: string, i: number) => new Date(Date.parse(`${start}T00:00:00`) + i * 7 * DAY)
