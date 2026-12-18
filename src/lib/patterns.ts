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
    'Szumó felhúzás', 'Good morning', 'Hiperextenzió', 'Kettlebell lendítés', 'Kábeles pull-through', 'Egylábas román felhúzás', 'Rack pull'] },
  lunge: { label: 'Egylábas', group: 'legs', compound: true, names: [
    'Bolgár guggolás', 'Kitörés kézisúlyzóval', 'Sétáló kitörés', 'Hátrafelé kitörés', 'Kitörés rúddal', 'Fellépés padra', 'Oldalkitörés'] },
  quad_iso: { label: 'Combfeszítő', group: 'legs', compound: false, names: [
    'Lábnyújtás gépen', 'Serleg guggolás (goblet)', 'Hack guggolás gépen', 'Sissy guggolás', 'Falnál ülés (wall sit)'] },
  ham_curl: { label: 'Combhajlító', group: 'legs', compound: false, names: [
    'Lábhajlítás gépen', 'Ülő lábhajlítás gépen', 'Álló egylábas lábhajlítás', 'Nordic hamstring', 'Román felhúzás kézisúlyzóval'] },
  glute: { label: 'Farizom', group: 'glutes', compound: false, names: [
    'Csípőemelés (hip thrust)', 'Csípőemelés gépen', 'Farizom híd', 'Farizomgép (glute kickback)', 'Kábeles hátrarúgás',
    'Combtávolító gép', 'Kábeles pull-through'] },
  adductor: { label: 'Combközelítő', group: 'legs', compound: false, names: ['Combközelítő gép', 'Kopenhágai plank', 'Szumó guggolás kézisúlyzóval'] },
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
  front_raise: { label: 'Előreemelés', group: 'shoulders', compound: false, names: ['Előreemelés kézisúlyzóval', 'Előreemelés csigán', 'Oldalemelés', 'Oldalemelés csigán'] },
  v_pull: { label: 'Függőleges húzás', group: 'back', compound: true, names: [
    'Lehúzás csigán', 'Lehúzó gép (lat pulldown machine)', 'Húzódzkodás', 'Húzódzkodás segítő gépen', 'Állúhúzás (fordított fogás)', 'Lehúzás szűk fogással',
    'Lehúzás fordított fogással', 'Egykaros lehúzás csigán', 'Gumiszalagos húzódzkodás', 'Segített húzódzkodás (társ / lábtámasz)', 'Negatív húzódzkodás'] },
  h_pull: { label: 'Evezés', group: 'back', compound: true, names: [
    'Ülő evezés csigán', 'Döntött törzsű evezés rúddal', 'Egykezes evezés kézisúlyzóval', 'Mellkastámaszos evezés gépen', 'Mellkastámaszos evezés kézisúlyzóval',
    'Evezés gépen', 'T-rúd evezés', 'Pendlay evezés', 'Egykaros evezés csigán', 'Evezés Smith-gépen', 'Ausztrál húzódzkodás'] },
  scap: { label: 'Lapocka, hát stabilitás', group: 'back', compound: false, names: [
    'Lapockahúzás függésben', 'Aktív függés (lapocka behúzva)', 'Superman', 'Face pull'] },
  lat_iso: { label: 'Széles hát (izolált)', group: 'back', compound: false, names: ['Nyújtott karú lehúzás csigán', 'Pullover kézisúlyzóval', 'Egykaros lehúzás csigán', 'Lehúzás csigán'] },
  shrug: { label: 'Csuklyás', group: 'back', compound: false, names: ['Vállvonogatás kézisúlyzóval', 'Vállvonogatás rúddal', 'Farmer séta'] },
  biceps: { label: 'Bicepsz', group: 'arms', compound: false, names: [
    'Bicepsz hajlítás kézisúlyzóval', 'EZ-rudas bicepsz hajlítás', 'Bicepsz hajlítás rúddal', 'Kalapács bicepsz', 'Bicepsz hajlítás csigán',
    'Scott-padon hajlítás', 'Scott-gép (bicepszgép)', 'Ferde padon bicepsz hajlítás', 'Bayesian bicepsz csigán',
    'Kötél kalapács csigán', 'Koncentrált bicepsz', 'Fordított fogású hajlítás', 'Zottman bicepsz'] },
  triceps: { label: 'Tricepsz', group: 'arms', compound: false, names: [
    'Tricepsz letolás csigán', 'Tricepsz letolás kötéllel', 'Francia nyomás', 'Fej feletti tricepsz kézisúlyzóval', 'Fej feletti tricepsz nyújtás csigán', 'Tricepszgép', 'Szűk fogású fekvenyomás',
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
    'Hollow hold', 'Dead bug', 'Bird dog', 'L-ülés', 'Hegymászó (mountain climber)'] },
  core_rot: { label: 'Törzs (forgatás, stabilitás)', group: 'core', compound: false, names: [
    'Pallof nyomás', 'Favágó csigán', 'Orosz csavarás', 'Törzsforgató gép', 'Oldalsó plank', 'Bőröndhordás (egykezes)',
    'Ablaktörlő (függésben vagy fekve)'] },
  full_body: { label: 'Egész test', group: 'full', compound: true, names: [
    'Thruster', 'Felhúzás + lökés (clean & press)', 'Erőfelvétel (power clean)', 'Kettlebell lendítés', 'Burpee',
    'Szánhúzás / tolás', 'Kettlebell török felállás', 'Medicinlabda csapás (ball slam)', 'Dobozra ugrás (box jump)'] },
  // finomabb alminták a helyettesítéshez (a tervösszeállító ezeket nem használja)
  triceps_oh: { label: 'Tricepsz, fej fölött', group: 'arms', compound: false, names: [
    'Fej feletti tricepsz kézisúlyzóval', 'Fej feletti tricepsz nyújtás csigán', 'Francia nyomás'] },
  triceps_push: { label: 'Tricepsz, letolás', group: 'arms', compound: false, names: [
    'Tricepsz letolás csigán', 'Tricepsz letolás kötéllel', 'Egykaros tricepsz letolás', 'Tricepszgép', 'Tricepsz kinyújtás (kickback)'] },
  close_press: { label: 'Szűk nyomás', group: 'arms', compound: false, names: [
    'Szűk fogású fekvenyomás', 'Gyémánt fekvőtámasz', 'Svéd fekvőtámasz (szűk)', 'Tolódzkodás', 'Padon tolódzkodás'] },
  glute_iso: { label: 'Farizom, izolált', group: 'glutes', compound: false, names: [
    'Farizomgép (glute kickback)', 'Kábeles hátrarúgás', 'Combtávolító gép'] },
  carry: { label: 'Hordás', group: 'full', compound: false, names: [
    'Farmer séta', 'Bőröndhordás (egykezes)', 'Fej feletti hordás', 'Szánhúzás / tolás'] },
  curl_preacher: { label: 'Bicepsz, Scott', group: 'arms', compound: false, names: ['Scott-padon hajlítás', 'Scott-gép (bicepszgép)', 'Koncentrált bicepsz'] },
  curl_cable: { label: 'Bicepsz, csigán', group: 'arms', compound: false, names: ['Bicepsz hajlítás csigán', 'Bayesian bicepsz csigán', 'Kötél kalapács csigán'] },
  curl_hammer: { label: 'Kalapács fogás', group: 'arms', compound: false, names: ['Kalapács bicepsz', 'Kötél kalapács csigán', 'Fordított fogású hajlítás', 'Zottman bicepsz'] },
  squat_machine: { label: 'Gépes guggolás', group: 'legs', compound: true, names: [
    'Hack guggolás gépen', 'Pendulum guggolás', 'Lábtolás gépen', 'Belt squat', 'Guggolás Smith-gépen'] },
  squat_db: { label: 'Kézisúlyzós guggolás', group: 'legs', compound: true, names: ['Serleg guggolás (goblet)', 'Szumó guggolás kézisúlyzóval', 'Front guggolás'] },
  quad_ext: { label: 'Combfeszítő, izolált', group: 'legs', compound: false, names: ['Lábnyújtás gépen', 'Sissy guggolás', 'Falnál ülés (wall sit)'] },
  hinge_hip: { label: 'Csípőlendítés', group: 'glutes', compound: false, names: ['Kettlebell lendítés', 'Kábeles pull-through', 'Csípőemelés (hip thrust)'] },
  press_machine: { label: 'Gépes mellnyomás', group: 'chest', compound: true, names: ['Mellgép (chest press)', 'Hammer Strength mellnyomás', 'Kábeles mellnyomás', 'Fekvenyomás Smith-gépen'] },
  core_antiext: { label: 'Has, stabilizálás', group: 'core', compound: false, names: ['Dead bug', 'Hollow hold', 'Plank', 'Bird dog', 'Ab wheel (hasgörgő)'] },
  core_twist: { label: 'Törzsforgatás', group: 'core', compound: false, names: ['Orosz csavarás', 'Favágó csigán', 'Törzsforgató gép', 'Ablaktörlő (függésben vagy fekve)'] },
  back_ext: { label: 'Hát alsó, csípő', group: 'back', compound: false, names: ['Hiperextenzió', 'Good morning', 'Superman', 'Bird dog'] },
  cardio_row: { label: 'Húzó kardió', group: 'cardio', compound: false, names: ['Evezőpad (ergométer)', 'SkiErg', 'Air bike (assault bike)'] },
  cardio_bike: { label: 'Kerékpár jellegű', group: 'cardio', compound: false, names: ['Szobabicikli', 'Air bike (assault bike)', 'Kerékpározás (szabadtéri)', 'Elliptikus tréner'] },
  cardio_run: { label: 'Futás, gyaloglás', group: 'cardio', compound: false, names: ['Futás', 'Futópad', 'Gyaloglás', 'Túrázás', 'Lépcsőzőgép', 'Elliptikus tréner'] },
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

/** Ezek a minták csak a helyettesítést finomítják, a gyakorlat „fő” mintája sosem ezek közül való. */
const SUB_PATTERNS = new Set<PatternId>([
  'triceps_oh', 'triceps_push', 'close_press', 'glute_iso', 'carry', 'curl_preacher', 'curl_cable', 'curl_hammer', 'squat_machine',
  'squat_db', 'quad_ext', 'hinge_hip', 'press_machine', 'core_antiext', 'core_twist', 'back_ext', 'cardio_row', 'cardio_bike', 'cardio_run',
])

/** A gyakorlat fő mozgásmintája (az első nem-finomító minta, ha nincs ilyen, az első). */
export function mainPattern(name: string): PatternId | undefined {
  const ps = patternsOf(name)
  return ps.find((p) => !SUB_PATTERNS.has(p)) ?? ps[0]
}

const family = (eq: string) => (eq === 'gép' || eq === 'kábel' ? 'machine' : eq === 'saját testsúly' ? 'body' : 'free')
const UNILATERAL = /egykezes|egykaros|egylábas|bolgár|kitörés|fellépés|pisztoly|koncentrált|egykezes/i
// a nevekben gyakori, de a hasonlóságról semmit nem mondó szavak
const STOP = new Set(['gépen', 'csigán', 'kézisúlyzóval', 'rúddal', 'saját', 'testsúllyal', 'gép', 'machine', 'kábeles', 'smith-gépen'])
const words = (n: string) => new Set(n.toLowerCase().replace(/[()/,]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !STOP.has(w)))

/**
 * Mennyire hasonlít a jelölt a kiinduló gyakorlathoz (nagyobb = jobb).
 * Szempontok: azonos fő mozgásminta, közös finomabb alminta, azonos eszköz / eszköztípus,
 * összetett ↔ izolált, azonos rögzítési mód, egyoldalú ↔ kétoldalú, közös szavak a névben.
 */
function similarity(ex: Exercise, c: Exercise): number {
  const pa = patternsOf(ex.name)
  const pb = patternsOf(c.name)
  const ma = mainPattern(ex.name)
  const mb = mainPattern(c.name)
  let s = 0
  if (ma && ma === mb) s += 40
  else if (ma && pb.includes(ma)) s += 22
  for (const p of pa) if (p !== ma && pb.includes(p)) s += SUB_PATTERNS.has(p) ? 38 : 8
  if (ex.equipment === c.equipment) s += 14
  else if (family(ex.equipment) === family(c.equipment)) s += 7
  const ca = ma ? PATTERNS[ma].compound : null
  const cb = mb ? PATTERNS[mb].compound : null
  if (ca != null && cb != null) s += ca === cb ? 8 : -14
  if (ex.tracking_type === c.tracking_type) s += 10
  else s -= 10
  if (UNILATERAL.test(ex.name) === UNILATERAL.test(c.name)) s += 4
  const wa = words(ex.name)
  const wb = words(c.name)
  let common = 0
  for (const w of wa) if (wb.has(w)) common++
  if (wa.size && wb.size) s += (12 * common) / Math.max(wa.size, wb.size)
  return s
}

/**
 * Helyettesítő gyakorlatok, a leghasonlóbbal kezdve. Jelöltek: azonos mozgásmintájú gyakorlatok,
 * ha kevés ilyen van, azonos izomcsoportú és rögzítésű gyakorlatok. done: a tag által már végzett
 * gyakorlatok (kis előny: ezeknél tudjuk, mekkora súllyal kezdjen).
 */
export function substitutes(ex: Exercise, all: Exercise[], done?: Set<string>): { exercise: Exercise; reason: string }[] {
  const byName = new Map(all.map((e) => [e.name, e]))
  const cands = new Map<string, { exercise: Exercise; reason: string; score: number }>()
  const pats = patternsOf(ex.name)
  for (const p of pats) {
    ;(PATTERNS[p].names as string[]).forEach((n, i) => {
      const e = byName.get(n)
      if (!e || e.id === ex.id || cands.has(e.id)) return
      // a lista sorrendje (szakmai ajánlási sorrend) kis súllyal számít
      cands.set(e.id, { exercise: e, reason: PATTERNS[mainPattern(e.name) ?? p].label, score: Math.max(0, 6 - i) * 0.5 })
    })
  }
  // csak a mintákba nem sorolt (pl. saját) gyakorlatoknál: azonos izomcsoport
  if (pats.length === 0) {
    const group = MUSCLE_GROUP[ex.muscle] ?? 'full'
    const sameGroup = (e: Exercise) => {
      const m = mainPattern(e.name)
      return m ? PATTERNS[m].group === group : e.muscle === ex.muscle
    }
    for (const e of all)
      if (e.id !== ex.id && !cands.has(e.id) && e.muscle === ex.muscle && e.tracking_type === ex.tracking_type && sameGroup(e))
        cands.set(e.id, { exercise: e, reason: `Szintén ${ex.muscle}`, score: -20 })
  }
  for (const c of cands.values()) c.score += similarity(ex, c.exercise) + (done?.has(c.exercise.id) ? 5 : 0)
  return [...cands.values()].sort((a, b) => b.score - a.score).map(({ exercise, reason }) => ({ exercise, reason }))
}

export const groupOfMuscle = (muscle: string): Group => MUSCLE_GROUP[muscle] ?? 'full'
