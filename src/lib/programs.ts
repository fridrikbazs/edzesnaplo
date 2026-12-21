/**
 * Kész edzésprogramok: napok, gyakorlatok, sorozat × ismétlés, a felépítés indoklása és a haladás szabálya.
 * Átvételkor a napokból sablonok, a beosztásból heti terv lesz (a gyakorlatokat név szerint keressük;
 * ha egy nincs meg, az elsőként megadott helyettesítőt vesszük).
 */
import { MORE_PROGRAMS } from './programsMore'
import type { Exercise } from './types'

export type Level = 'kezdő' | 'középhaladó' | 'haladó'
/** milyen eszközzel megy: saját testsúly, gépek, szabad súlyok, vagy vegyesen */
export type Equip = 'testsúlyos' | 'gépes' | 'súlyzós' | 'vegyes'
export interface ProgramExercise {
  /** gyakorlat neve; tömbnél az első létező számít */
  n: string | string[]
  s: number
  /** ismétlés (null: idő vagy táv alapú) */
  r: number | null
  /** azonos szám = szuperszett / kör */
  ss?: number
  note?: string
}
export interface ProgramDay { key: string; name: string; focus: string; exercises: ProgramExercise[] }
export interface Program {
  id: string
  name: string
  level: Level
  goal: string
  days: number
  weeks: string
  equipment: string
  kind: Equip
  summary: string
  why: string[]
  progression: string
  /** a hét napjainak sorrendje a nap-kulcsokkal (pl. A, B, A) */
  rotation: string[]
  dayList: ProgramDay[]
}

const d = (key: string, name: string, focus: string, exercises: ProgramExercise[]): ProgramDay => ({ key, name, focus, exercises })

const BASE_PROGRAMS: Program[] = [
  {
    id: 'beginner-fb',
    name: 'Kezdő teljes test',
    level: 'kezdő',
    goal: 'Alapok, technika, általános erő',
    days: 3,
    weeks: '8–12 hét',
    equipment: 'Rúd, kézisúlyzó, csiga',
    kind: 'vegyes',
    summary: 'Két váltakozó teljes test edzés (A/B) heti háromszor. Minden fő mozgásminta minden héten többször előkerül.',
    why: [
      'Kezdőként az izmok heti 2–3 ingerre fejlődnek a legjobban, ezért minden edzés teljes test.',
      'Kevés gyakorlat, sok gyakorlás: a technika gyorsan rögzül.',
      'A és B váltja egymást, így két hét alatt mindkettő háromszor jön.',
    ],
    progression: 'Ha minden sorozatban megvan a felső ismétlésszám jó technikával, a következő alkalommal +2,5 kg (kézisúlyzónál +2 kg). Ha kétszer egymás után nem megy, 10%-kal vissza, és újra fel.',
    rotation: ['A', 'B', 'A'],
    dayList: [
      d('A', 'Teljes test A', 'guggolás, nyomás, evezés', [
        { n: ['Guggolás (rúd)', 'Serleg guggolás (goblet)'], s: 3, r: 8 },
        { n: 'Fekvenyomás', s: 3, r: 8 },
        { n: ['Döntött törzsű evezés rúddal', 'Ülő evezés csigán'], s: 3, r: 10 },
        { n: 'Vállból nyomás kézisúlyzóval', s: 2, r: 10 },
        { n: 'Plank', s: 3, r: null, note: '30–45 mp' },
      ]),
      d('B', 'Teljes test B', 'csípő, felső húzás, egylábas', [
        { n: 'Román felhúzás', s: 3, r: 10 },
        { n: ['Lehúzás csigán', 'Húzódzkodás segítő gépen'], s: 3, r: 10 },
        { n: 'Ferde nyomás kézisúlyzóval', s: 3, r: 10 },
        { n: 'Kitörés kézisúlyzóval', s: 2, r: 10, note: 'lábanként' },
        { n: 'Face pull', s: 2, r: 15 },
      ]),
    ],
  },
  {
    id: 'machines-beginner',
    name: 'Gépes kezdő',
    level: 'kezdő',
    goal: 'Biztonságos kezdés, izomépítés',
    days: 3,
    weeks: '6–10 hét',
    equipment: 'Csak gépek és csiga',
    kind: 'gépes',
    summary: 'Teljes test edzés főleg gépeken: könnyű beállítani, kicsi a sérülésveszély, gyorsan lehet emelni a súlyt.',
    why: [
      'A gépek vezetik a mozgást, így a technika helyett az erőkifejtésre lehet figyelni.',
      'Minden nagy izomcsoport kap 2–3 sorozatot alkalmanként, heti 6–9 sorozat izmonként kezdésnek bőven elég.',
    ],
    progression: '10–12 ismétlés között dolgozz. Ha mindhárom sorozat megvan 12-vel, lépj egyet a súlyon.',
    rotation: ['A', 'A', 'A'],
    dayList: [
      d('A', 'Gépes teljes test', 'minden nagy izom', [
        { n: 'Lábtolás gépen', s: 3, r: 12 },
        { n: ['Mellgép (chest press)', 'Hammer Strength mellnyomás'], s: 3, r: 12 },
        { n: ['Lehúzás csigán', 'Lehúzó gép (lat pulldown machine)'], s: 3, r: 12 },
        { n: 'Lábhajlítás gépen', s: 2, r: 12 },
        { n: ['Evezés gépen', 'Ülő evezés csigán'], s: 3, r: 12 },
        { n: 'Vállnyomó gép', s: 2, r: 12 },
        { n: 'Hasprés gépen', s: 2, r: 15 },
      ]),
    ],
  },
  {
    id: 'strength-5x5',
    name: 'Erő 5×5',
    level: 'kezdő',
    goal: 'Nyers erő a nagy gyakorlatokban',
    days: 3,
    weeks: '8–12 hét',
    equipment: 'Rúd, pad, guggolóállvány',
    kind: 'súlyzós',
    summary: 'Három alapgyakorlat alkalmanként, 5 sorozat 5 ismétléssel. Egyszerű, mérhető, gyors erőnövekedés.',
    why: [
      'Az 5-ös ismétlés az erő és az izom közti jó kompromisszum.',
      'A guggolás minden edzésen szerepel, mert ez fejlődik a leglassabban, de a legtöbbet adja.',
      'A felhúzás csak 1 sorozat, mert ez fáraszt a legjobban.',
    ],
    progression: 'Minden sikeres edzés után +2,5 kg (felhúzásnál +5 kg). Ha háromszor nem jön ki az 5×5, 10%-ot vissza.',
    rotation: ['A', 'B', 'A'],
    dayList: [
      d('A', '5×5 A', 'guggolás, fekvenyomás, evezés', [
        { n: 'Guggolás (rúd)', s: 5, r: 5 },
        { n: 'Fekvenyomás', s: 5, r: 5 },
        { n: ['Döntött törzsű evezés rúddal', 'Pendlay evezés'], s: 5, r: 5 },
      ]),
      d('B', '5×5 B', 'guggolás, vállból nyomás, felhúzás', [
        { n: 'Guggolás (rúd)', s: 5, r: 5 },
        { n: 'Vállból nyomás rúddal', s: 5, r: 5 },
        { n: 'Felhúzás', s: 1, r: 5 },
      ]),
    ],
  },
  {
    id: 'upper-lower',
    name: 'Felső / alsó',
    level: 'középhaladó',
    goal: 'Izomtömeg és erő egyensúlyban',
    days: 4,
    weeks: '8–12 hét',
    equipment: 'Teljes edzőterem',
    kind: 'vegyes',
    summary: 'Négy nap: kétszer felsőtest, kétszer láb. Minden izom heti kétszer, bőven elég sorozattal.',
    why: [
      'Heti kétszeri edzés izmonként a legjobb arány a fejlődés és a regeneráció között.',
      'Az A nap nehezebb (6–8 ismétlés), a B nap volumenesebb (10–12), így erő és tömeg is épül.',
      'A kar a végén szuperszettben megy, ami időt spórol.',
    ],
    progression: 'Kettős progresszió: ha minden sorozatban megvan a felső ismétlés, emelj súlyt, és kezdd újra az alsóról.',
    rotation: ['UA', 'LA', 'UB', 'LB'],
    dayList: [
      d('UA', 'Felső A (nehéz)', 'mell, hát, váll, kar', [
        { n: 'Fekvenyomás', s: 4, r: 6 },
        { n: 'Döntött törzsű evezés rúddal', s: 4, r: 6 },
        { n: 'Vállból nyomás kézisúlyzóval', s: 3, r: 8 },
        { n: ['Húzódzkodás', 'Lehúzás csigán'], s: 3, r: 8 },
        { n: 'Bicepsz hajlítás rúddal', s: 3, r: 10, ss: 1 },
        { n: 'Tricepsz letolás csigán', s: 3, r: 10, ss: 1 },
      ]),
      d('LA', 'Alsó A (nehéz)', 'guggolás, hátsó lánc', [
        { n: 'Guggolás (rúd)', s: 4, r: 6 },
        { n: 'Román felhúzás', s: 3, r: 8 },
        { n: 'Lábtolás gépen', s: 3, r: 10 },
        { n: 'Lábhajlítás gépen', s: 3, r: 10 },
        { n: 'Vádliemelés gépen', s: 4, r: 12 },
      ]),
      d('UB', 'Felső B (volumen)', 'ferde mell, széles hát, oldalsó váll', [
        { n: 'Ferde nyomás kézisúlyzóval', s: 3, r: 10 },
        { n: 'Ülő evezés csigán', s: 3, r: 12 },
        { n: 'Lehúzás csigán', s: 3, r: 12 },
        { n: 'Kábeles tárogatás', s: 3, r: 12 },
        { n: 'Oldalemelés', s: 3, r: 15, ss: 1 },
        { n: 'Face pull', s: 3, r: 15, ss: 1 },
        { n: 'Kalapács bicepsz', s: 2, r: 12, ss: 2 },
        { n: 'Francia nyomás', s: 2, r: 12, ss: 2 },
      ]),
      d('LB', 'Alsó B (volumen)', 'egylábas, farizom, has', [
        { n: 'Bolgár guggolás', s: 3, r: 10, note: 'lábanként' },
        { n: 'Csípőemelés (hip thrust)', s: 3, r: 10 },
        { n: 'Lábnyújtás gépen', s: 3, r: 12 },
        { n: ['Ülő lábhajlítás gépen', 'Lábhajlítás gépen'], s: 3, r: 12 },
        { n: 'Lábemelés függésben', s: 3, r: 12 },
      ]),
    ],
  },
  {
    id: 'ppl',
    name: 'Push / Pull / Legs',
    level: 'középhaladó',
    goal: 'Izomtömeg (testépítő jelleg)',
    days: 3,
    weeks: '8–12 hét (6 napon haladóknak)',
    equipment: 'Teljes edzőterem',
    kind: 'vegyes',
    summary: 'Nyomó-, húzó- és lábnap. Heti 3 nappal kényelmes, haladóként heti 6-tal minden izom kétszer kap.',
    why: [
      'Az egy napon dolgozó izmok együttműködnek (pl. mell, váll, tricepsz), így az edzés hatékony.',
      'Minden nap egy nehéz alapgyakorlattal indul, utána jönnek a kiegészítők magasabb ismétléssel.',
    ],
    progression: 'Alapgyakorlatnál 6–8, kiegészítőnél 10–15 ismétlés. A felső határ elérésekor súlyemelés.',
    rotation: ['P', 'H', 'L'],
    dayList: [
      d('P', 'Push (nyomó)', 'mell, váll, tricepsz', [
        { n: 'Fekvenyomás', s: 4, r: 6 },
        { n: 'Vállból nyomás kézisúlyzóval', s: 3, r: 10 },
        { n: 'Ferde nyomás kézisúlyzóval', s: 3, r: 10 },
        { n: 'Oldalemelés', s: 3, r: 15 },
        { n: 'Tricepsz letolás csigán', s: 3, r: 12, ss: 1 },
        { n: ['Fej feletti tricepsz nyújtás csigán', 'Francia nyomás'], s: 3, r: 12, ss: 1 },
      ]),
      d('H', 'Pull (húzó)', 'hát, hátsó váll, bicepsz', [
        { n: ['Húzódzkodás', 'Lehúzás csigán'], s: 4, r: 8 },
        { n: 'Döntött törzsű evezés rúddal', s: 3, r: 8 },
        { n: 'Egykezes evezés kézisúlyzóval', s: 3, r: 10 },
        { n: 'Face pull', s: 3, r: 15 },
        { n: 'Bicepsz hajlítás kézisúlyzóval', s: 3, r: 12, ss: 1 },
        { n: 'Kalapács bicepsz', s: 3, r: 12, ss: 1 },
      ]),
      d('L', 'Legs (láb)', 'comb, farizom, vádli, has', [
        { n: 'Guggolás (rúd)', s: 4, r: 6 },
        { n: 'Román felhúzás', s: 3, r: 8 },
        { n: 'Lábtolás gépen', s: 3, r: 12 },
        { n: 'Lábhajlítás gépen', s: 3, r: 12 },
        { n: 'Vádliemelés gépen', s: 4, r: 15 },
        { n: 'Plank', s: 3, r: null, note: '45–60 mp' },
      ]),
    ],
  },
  {
    id: 'home-db',
    name: 'Otthoni kézisúlyzós',
    level: 'kezdő',
    goal: 'Erőnlét otthon, kevés eszközzel',
    days: 3,
    weeks: '6–10 hét',
    equipment: 'Két kézisúlyzó, pad vagy szék',
    kind: 'súlyzós',
    summary: 'Teljes test edzés két kézisúlyzóval és saját testsúllyal. A végén egy rövid kör az állóképességért.',
    why: [
      'Kevés súllyal az ismétlésszám és a lassú, kontrollált leengedés adja az ingert.',
      'A záró kör (szuperszett) megemeli a pulzust, így kardió is van benne.',
    ],
    progression: 'Ha 15 ismétlés könnyen megy, lassíts (3 mp leengedés), vagy válts nehezebb változatra (pl. egylábas).',
    rotation: ['A', 'B', 'A'],
    dayList: [
      d('A', 'Otthoni A', 'láb, nyomás, evezés', [
        { n: 'Serleg guggolás (goblet)', s: 3, r: 12 },
        { n: 'Fekvenyomás kézisúlyzóval', s: 3, r: 12 },
        { n: 'Egykezes evezés kézisúlyzóval', s: 3, r: 12 },
        { n: 'Fekvőtámasz', s: 2, r: 12, ss: 1 },
        { n: 'Hegymászó (mountain climber)', s: 2, r: 20, ss: 1 },
        { n: 'Plank', s: 2, r: null, ss: 1, note: '30 mp' },
      ]),
      d('B', 'Otthoni B', 'csípő, váll, egylábas', [
        { n: 'Román felhúzás kézisúlyzóval', s: 3, r: 12 },
        { n: 'Vállból nyomás kézisúlyzóval', s: 3, r: 10 },
        { n: 'Bolgár guggolás', s: 3, r: 10, note: 'lábanként' },
        { n: 'Pullover kézisúlyzóval', s: 2, r: 12 },
        { n: 'Burpee', s: 3, r: 10, ss: 1 },
        { n: 'Dead bug', s: 3, r: 12, ss: 1 },
      ]),
    ],
  },
  {
    id: 'hybrid',
    name: 'Erő + futás',
    level: 'középhaladó',
    goal: 'Erő megtartása futóedzés mellett',
    days: 2,
    weeks: 'futóterv mellé, folyamatosan',
    equipment: 'Edzőterem',
    kind: 'vegyes',
    summary: 'Két rövid, futóbarát erőedzés: láb és törzs stabilitás, sérülésmegelőzés. Futótervvel együtt ideális.',
    why: [
      'Az erősebb farizom, combhajlító és vádli csökkenti a futósérülések kockázatát.',
      'Kevés, de nehéz sorozat: kevés izomláz, nem rontja a futóedzést.',
      'A futás utáni napra vagy a könnyű futás napjára tedd, ne a hosszú futás elé.',
    ],
    progression: 'Alacsony ismétlés (5–8) nehéz súllyal; a has- és stabilitásgyakorlatoknál az időt/ismétlést növeld.',
    rotation: ['A', 'B'],
    dayList: [
      d('A', 'Futóerő A', 'egylábas erő, vádli', [
        { n: 'Bolgár guggolás', s: 3, r: 8, note: 'lábanként' },
        { n: 'Román felhúzás', s: 3, r: 6 },
        { n: 'Egylábas vádliemelés kézisúlyzóval', s: 3, r: 12 },
        { n: 'Kopenhágai plank', s: 2, r: null, note: '20–30 mp oldalanként' },
        { n: 'Pallof nyomás', s: 2, r: 12 },
      ]),
      d('B', 'Futóerő B', 'farizom, combhajlító, törzs', [
        { n: ['Trap bar felhúzás', 'Felhúzás'], s: 3, r: 5 },
        { n: 'Fellépés padra', s: 3, r: 8, note: 'lábanként' },
        { n: 'Nordic hamstring', s: 3, r: 5 },
        { n: 'Csípőemelés (hip thrust)', s: 3, r: 8 },
        { n: 'Oldalsó plank', s: 2, r: null, note: '30 mp oldalanként' },
      ]),
    ],
  },
]

const LEVEL_ORDER: Level[] = ['kezdő', 'középhaladó', 'haladó']
/** Összes program szint szerint rendezve (szinten belül a megadás sorrendjében). */
export const PROGRAMS: Program[] = [...BASE_PROGRAMS, ...MORE_PROGRAMS]
  .map((p, i) => ({ p, i }))
  .sort((a, b) => LEVEL_ORDER.indexOf(a.p.level) - LEVEL_ORDER.indexOf(b.p.level) || a.i - b.i)
  .map((x) => x.p)

export const EQUIP_LABEL: Record<Equip, string> = { testsúlyos: 'Testsúlyos', gépes: 'Gépes', súlyzós: 'Súlyzós', vegyes: 'Vegyes' }

/**
 * Egy edzésnap becsült hossza percben: bemelegítés + sorozatonként munka (ismétlésenként ~3,5 mp + beállás)
 * és pihenő az ismétlésszám szerint (nehéz sorozat után több). Szuperszettben a pihenő csak a kör végén van.
 */
export function dayMinutes(day: ProgramDay): number {
  const rest = (r: number | null) => (r == null ? 45 : r <= 5 ? 180 : r <= 8 ? 135 : r <= 12 ? 90 : 60)
  const work = (r: number | null) => (r == null ? 40 : r * 3.5 + 15)
  let sec = 5 * 60 // bemelegítés
  const ex = day.exercises
  for (let i = 0; i < ex.length; i++) {
    const pe = ex[i]
    const lastInBlock = pe.ss == null || ex[i + 1]?.ss !== pe.ss
    sec += pe.s * work(pe.r) + (lastInBlock ? pe.s * rest(pe.r) : pe.s * 15) + 45 // átállás gyakorlatonként
  }
  return Math.round(sec / 60 / 5) * 5
}

/** A program napjainak hossza: legrövidebb–leghosszabb. */
export function programMinutes(p: Program): [number, number] {
  const m = p.dayList.map(dayMinutes)
  return [Math.min(...m), Math.max(...m)]
}
export type Length = 'rövid' | 'közepes' | 'hosszú'
export const lengthOf = (p: Program): Length => { const max = programMinutes(p)[1]; return max <= 45 ? 'rövid' : max <= 60 ? 'közepes' : 'hosszú' }
export const minutesText = (p: Program) => { const [a, b] = programMinutes(p); return a === b ? `~${a} perc` : `${a}–${b} perc` }

/** A programgyakorlat feloldása a tényleges gyakorlatra (név szerint). */
export function resolveExercise(pe: ProgramExercise, byName: Map<string, Exercise>): Exercise | null {
  for (const n of Array.isArray(pe.n) ? pe.n : [pe.n]) {
    const e = byName.get(n.toLowerCase())
    if (e) return e
  }
  return null
}

export const LEVEL_STYLE: Record<Level, string> = {
  kezdő: 'text-accent border-accent/40',
  középhaladó: 'text-amber-300 border-amber-400/40',
  haladó: 'text-red-300 border-red-400/40',
}
