/**
 * Mozgásminták: mely gyakorlatok helyettesíthetik egymást (pl. ha foglalt a gép),
 * és ebből dolgozik az edzésterv-összeállító is. A listák sorrendje = ajánlási sorrend.
 */
import type { Exercise } from './types'

export type Group = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'glutes' | 'core' | 'cardio' | 'full'

export interface Pattern {
  label: string
  group: Group
  compound: boolean
  names: string[]
}

export const PATTERNS = {
  squat: { label: 'Guggolás jellegű', group: 'legs', compound: true, names: [
    'Guggolás (rúd)', 'Hack guggolás gépen', 'Lábtolás gépen', 'Guggolás Smith-gépen', 'Pendulum guggolás',
    'Belt squat', 'Front guggolás', 'Serleg guggolás (goblet)', 'Szumó guggolás kézisúlyzóval', 'Pisztolyguggolás',
    'Guggolás saját testsúllyal', 'Ugró guggolás'] },
  hinge: { label: 'Csípő-hajlítás (felhúzás)', group: 'legs', compound: true, names: [
    'Román felhúzás', 'Felhúzás', 'Trap bar felhúzás', 'Román felhúzás kézisúlyzóval', 'Nyújtott lábú felhúzás',
    'Szumó felhúzás', 'Good morning', 'Kettlebell lendítés', 'Kábeles pull-through', 'Egylábas román felhúzás', 'Rack pull'] },
  lunge: { label: 'Egylábas', group: 'legs', compound: true, names: [
    'Bolgár guggolás', 'Kitörés kézisúlyzóval', 'Sétáló kitörés', 'Hátrafelé kitörés', 'Kitörés rúddal', 'Fellépés padra', 'Oldalkitörés'] },
  quad_iso: { label: 'Combfeszítő', group: 'legs', compound: false, names: [
    'Lábnyújtás gépen', 'Serleg guggolás (goblet)', 'Hack guggolás gépen', 'Sissy guggolás', 'Falnál ülés (wall sit)'] },
  ham_curl: { label: 'Combhajlító', group: 'legs', compound: false, names: [
    'Lábhajlítás gépen', 'Ülő lábhajlítás gépen', 'Álló egylábas lábhajlítás', 'Nordic hamstring', 'Román felhúzás kézisúlyzóval'] },
  glute: { label: 'Farizom', group: 'glutes', compound: false, names: [
    'Csípőemelés (hip thrust)', 'Csípőemelés gépen', 'Farizom híd', 'Farizomgép (glute kickback)', 'Kábeles hátrarúgás',
    'Combtávolító gép', 'Kábeles pull-through'] },
  adductor: { label: 'Combközelítő', group: 'legs', compound: false, names: ['Combközelítő gép', 'Szumó guggolás kézisúlyzóval'] },
  calf: { label: 'Vádli', group: 'legs', compound: false, names: [
    'Vádliemelés gépen', 'Ülő vádliemelés gépen', 'Vádliemelés lábtoló gépen', 'Vádliemelés Smith-gépen',
    'Egylábas vádliemelés kézisúlyzóval', 'Vádliemelés saját testsúllyal'] },
  h_push: { label: 'Vízszintes nyomás', group: 'chest', compound: true, names: [
    'Fekvenyomás', 'Fekvenyomás kézisúlyzóval', 'Mellgép (chest press)', 'Hammer Strength mellnyomás', 'Fekvenyomás Smith-gépen',
    'Kábeles mellnyomás', 'Negatív fekvenyomás', 'Fekvőtámasz', 'Lábemelt fekvőtámasz', 'Ferde fekvőtámasz (kéz magasan)', 'Térdelő fekvőtámasz'] },
  incline_push: { label: 'Ferde nyomás', group: 'chest', compound: true, names: [
    'Ferde nyomás kézisúlyzóval', 'Ferde fekvenyomás', 'Ferde mellgép', 'Ferde fekvenyomás Smith-gépen', 'Landmine nyomás'] },
  chest_fly: { label: 'Tárogatás', group: 'chest', compound: false, names: [
    'Tárogatás gépen (pec deck)', 'Kábeles tárogatás', 'Tárogatás kézisúlyzóval', 'Alsó csigás tárogatás',
    'Felső csigás tárogatás', 'Ferde tárogatás kézisúlyzóval'] },
  dip: { label: 'Tolódzkodás', group: 'chest', compound: true, names: [
    'Tolódzkodás', 'Tolódzkodó gép', 'Segített tolódzkodás gépen', 'Padon tolódzkodás', 'Svéd fekvőtámasz (szűk)'] },
  v_push: { label: 'Vállból nyomás', group: 'shoulders', compound: true, names: [
    'Vállból nyomás kézisúlyzóval', 'Vállnyomó gép', 'Vállból nyomás rúddal', 'Arnold-nyomás', 'Ülő vállnyomás rúddal',
    'Vállnyomás Smith-gépen', 'Landmine nyomás', 'Pike fekvőtámasz', 'Kézenállás fekvőtámasz'] },
  lateral: { label: 'Oldalemelés', group: 'shoulders', compound: false, names: [
    'Oldalemelés', 'Oldalemelés csigán', 'Oldalemelő gép', 'Állig húzás'] },
  rear_delt: { label: 'Hátsó váll', group: 'shoulders', compound: false, names: [
    'Face pull', 'Fordított tárogatás gépen', 'Döntött törzsű oldalemelés', 'Hátsó váll keresztező csigán',
    'Gumiszalag széthúzás', 'Y-T-W emelés', 'Külső rotáció csigán'] },
  front_raise: { label: 'Előreemelés', group: 'shoulders', compound: false, names: ['Előreemelés kézisúlyzóval', 'Előreemelés csigán'] },
  v_pull: { label: 'Függőleges húzás', group: 'back', compound: true, names: [
    'Lehúzás csigán', 'Húzódzkodás', 'Húzódzkodás segítő gépen', 'Állúhúzás (fordított fogás)', 'Lehúzás szűk fogással',
    'Lehúzás fordított fogással', 'Egykaros lehúzás csigán', 'Gumiszalagos húzódzkodás', 'Segített húzódzkodás (társ / lábtámasz)', 'Negatív húzódzkodás'] },
  h_pull: { label: 'Evezés', group: 'back', compound: true, names: [
    'Ülő evezés csigán', 'Döntött törzsű evezés rúddal', 'Egykezes evezés kézisúlyzóval', 'Mellkastámaszos evezés gépen',
    'Evezés gépen', 'T-rúd evezés', 'Pendlay evezés', 'Egykaros evezés csigán', 'Evezés Smith-gépen', 'Ausztrál húzódzkodás'] },
  scap: { label: 'Lapocka, hát stabilitás', group: 'back', compound: false, names: [
    'Lapockahúzás függésben', 'Aktív függés (lapocka behúzva)', 'Superman', 'Hiperextenzió', 'Face pull'] },
  lat_iso: { label: 'Széles hát (izolált)', group: 'back', compound: false, names: ['Nyújtott karú lehúzás csigán', 'Pullover kézisúlyzóval'] },
  shrug: { label: 'Csuklyás', group: 'back', compound: false, names: ['Vállvonogatás kézisúlyzóval', 'Vállvonogatás rúddal', 'Farmer séta'] },
  biceps: { label: 'Bicepsz', group: 'arms', compound: false, names: [
    'Bicepsz hajlítás kézisúlyzóval', 'EZ-rudas bicepsz hajlítás', 'Bicepsz hajlítás rúddal', 'Kalapács bicepsz', 'Bicepsz hajlítás csigán',
    'Scott-padon hajlítás', 'Scott-gép (bicepszgép)', 'Ferde padon bicepsz hajlítás', 'Bayesian bicepsz csigán',
    'Kötél kalapács csigán', 'Koncentrált bicepsz', 'Fordított fogású hajlítás', 'Zottman bicepsz'] },
  triceps: { label: 'Tricepsz', group: 'arms', compound: false, names: [
    'Tricepsz letolás csigán', 'Tricepsz letolás kötéllel', 'Francia nyomás', 'Tricepszgép', 'Szűk fogású fekvenyomás',
    'Egykaros tricepsz letolás', 'Tricepsz kinyújtás (kickback)', 'Padon tolódzkodás', 'Svéd fekvőtámasz (szűk)', 'Gyémánt fekvőtámasz'] },
  forearm: { label: 'Alkar', group: 'arms', compound: false, names: [
    'Csuklóhajlítás', 'Csuklóhajlítás kézisúlyzóval', 'Fordított csuklóhajlítás', 'Csuklóhajlítás háta mögött', 'Csuklóhenger (wrist roller)',
    'Fordított fogású hajlítás', 'Zottman bicepsz', 'Alkarforgatás kézisúlyzóval'] },
  grip: { label: 'Fogáserő, függés', group: 'arms', compound: false, names: [
    'Holt függés (dead hang)', 'Aktív függés (lapocka behúzva)', 'Törölközős függés', 'Egykezes függés', 'Farmer séta',
    'Tárcsacsípés (plate pinch)', 'Kézierősítő szorítás', 'Bőröndhordás (egykezes)'] },
  core: { label: 'Has', group: 'core', compound: false, names: [
    'Kábeles hasprés (térdelő)', 'Hasprés gépen', 'Lábemelés függésben', "Lábemelés támaszban (captain's chair)", 'Plank',
    'Ab wheel (hasgörgő)', 'Hasprés', 'Felülés', 'Térdemelés függésben', 'Fekvő lábemelés', 'Kerékpáros hasprés',
    'Hollow hold', 'Dead bug', 'L-ülés', 'Hegymászó (mountain climber)'] },
  core_rot: { label: 'Törzs (forgatás, stabilitás)', group: 'core', compound: false, names: [
    'Pallof nyomás', 'Favágó csigán', 'Orosz csavarás', 'Törzsforgató gép', 'Oldalsó plank', 'Bird dog', 'Bőröndhordás (egykezes)',
    'Ablaktörlő (függésben vagy fekve)'] },
  full_body: { label: 'Egész test', group: 'full', compound: true, names: [
    'Thruster', 'Felhúzás + lökés (clean & press)', 'Erőfelvétel (power clean)', 'Kettlebell lendítés', 'Burpee',
    'Szánhúzás / tolás', 'Kettlebell török felállás', 'Medicinlabda csapás (ball slam)', 'Dobozra ugrás (box jump)'] },
  cardio: { label: 'Kardió', group: 'cardio', compound: false, names: [
    'Futás', 'Futópad', 'Evezőpad (ergométer)', 'Szobabicikli', 'Elliptikus tréner', 'Air bike (assault bike)', 'SkiErg',
    'Lépcsőzőgép', 'Kerékpározás (szabadtéri)', 'Úszás', 'Gyaloglás', 'Ugrókötél', 'Túrázás', 'Kötélhullámzás (battle rope)', 'Terpeszugrás (jumping jack)'] },
} satisfies Record<string, Pattern>

export type PatternId = keyof typeof PATTERNS

/** Egy gyakorlat mozgásmintái (egy gyakorlat több mintában is szerepelhet). */
export function patternsOf(name: string): PatternId[] {
  return (Object.keys(PATTERNS) as PatternId[]).filter((p) => (PATTERNS[p].names as string[]).includes(name))
}

const MUSCLE_GROUP: Record<string, Group> = {
  mell: 'chest', hát: 'back', váll: 'shoulders', kar: 'arms', láb: 'legs', has: 'core', kardió: 'cardio', egyéb: 'full',
}

/**
 * Helyettesítő gyakorlatok, a legjobb javaslattal kezdve: előbb az azonos mozgásmintájúak,
 * utána az azonos izomcsoportúak.
 */
export function substitutes(ex: Exercise, all: Exercise[]): { exercise: Exercise; reason: string }[] {
  const byName = new Map(all.map((e) => [e.name, e]))
  const seen = new Set([ex.id])
  const out: { exercise: Exercise; reason: string }[] = []
  for (const p of patternsOf(ex.name)) {
    for (const n of PATTERNS[p].names) {
      const e = byName.get(n)
      if (e && !seen.has(e.id)) {
        seen.add(e.id)
        out.push({ exercise: e, reason: PATTERNS[p].label })
      }
    }
  }
  // a legjobban hasonlító elöl: azonos rögzítési mód (pl. súlyos helyett ne saját testsúlyos legyen az első)
  out.sort((a, b) => Number(b.exercise.tracking_type === ex.tracking_type) - Number(a.exercise.tracking_type === ex.tracking_type))
  // saját (egyedi) gyakorlatoknál vagy ha kevés a találat: azonos izomcsoport
  if (out.length < 4) {
    for (const e of all)
      if (!seen.has(e.id) && e.muscle === ex.muscle && e.tracking_type === ex.tracking_type) {
        seen.add(e.id)
        out.push({ exercise: e, reason: `Szintén ${ex.muscle}` })
      }
  }
  return out
}

export const groupOfMuscle = (muscle: string): Group => MUSCLE_GROUP[muscle] ?? 'full'
