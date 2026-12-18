/**
 * Gyakorlatok célizmai (a bemutató ábrához), finomabb izomcsoport-bontás a választóhoz
 * és rövid mozdulatleírás mozgásminta szerint.
 */
import type { Highlight } from '../components/BodyMap'
import { patternsOf, type PatternId } from './patterns'
import type { Exercise } from './types'

type H = keyof Highlight
const PM: Partial<Record<PatternId, { p: H[]; s?: H[] }>> = {
  squat: { p: ['quads', 'glutes'], s: ['hamstrings', 'abs'] },
  hinge: { p: ['hamstrings', 'glutes'], s: ['back', 'forearms'] },
  lunge: { p: ['quads', 'glutes'], s: ['hamstrings', 'calves'] },
  quad_iso: { p: ['quads'] },
  ham_curl: { p: ['hamstrings'], s: ['calves'] },
  glute: { p: ['glutes'], s: ['hamstrings'] },
  adductor: { p: ['quads'], s: ['glutes'] },
  calf: { p: ['calves'] },
  h_push: { p: ['chest'], s: ['triceps', 'shoulders'] },
  incline_push: { p: ['chest', 'shoulders'], s: ['triceps'] },
  chest_fly: { p: ['chest'], s: ['shoulders'] },
  dip: { p: ['chest', 'triceps'], s: ['shoulders'] },
  v_push: { p: ['shoulders'], s: ['triceps'] },
  lateral: { p: ['shoulders'] },
  rear_delt: { p: ['shoulders'], s: ['back'] },
  front_raise: { p: ['shoulders'] },
  v_pull: { p: ['back'], s: ['biceps', 'forearms'] },
  h_pull: { p: ['back'], s: ['biceps', 'shoulders'] },
  lat_iso: { p: ['back'] },
  shrug: { p: ['back'], s: ['forearms'] },
  biceps: { p: ['biceps'], s: ['forearms'] },
  triceps: { p: ['triceps'] },
  forearm: { p: ['forearms'], s: ['biceps'] },
  grip: { p: ['forearms'], s: ['back'] },
  core: { p: ['abs'] },
  core_rot: { p: ['abs'] },
  scap: { p: ['back'], s: ['shoulders'] },
  full_body: { p: ['quads', 'glutes', 'shoulders'], s: ['back', 'hamstrings', 'triceps'] },
  cardio: { p: ['quads', 'calves'], s: ['hamstrings', 'glutes'] },
  carry: { p: ['forearms', 'shoulders'], s: ['abs', 'back'] },
}

const BY_MUSCLE: Record<string, { p: H[]; s?: H[] }> = {
  mell: { p: ['chest'] }, hát: { p: ['back'] }, váll: { p: ['shoulders'] }, kar: { p: ['biceps', 'triceps'] },
  láb: { p: ['quads', 'hamstrings', 'glutes'], s: ['calves'] }, has: { p: ['abs'] }, kardió: { p: ['quads', 'calves'] },
}

/** A gyakorlat fő (élénkzöld) és segítő (halványzöld) izmai. */
export function targetsOf(ex: Exercise): Highlight {
  const ps = patternsOf(ex.name)
  const src = ps.length ? ps.map((p) => PM[p]).filter(Boolean) as { p: H[]; s?: H[] }[] : [BY_MUSCLE[ex.muscle] ?? { p: [] }]
  // az első minta a mérvadó (pl. Farmer séta: fogás), a többiből csak segítő izom lesz
  const out: Highlight = {}
  src.forEach((x, i) => {
    for (const m of x.s ?? []) out[m] ??= 'secondary'
    for (const m of x.p) out[m] = i === 0 || out[m] === 'primary' ? 'primary' : (out[m] ?? 'secondary')
  })
  return out
}

/** Finomabb csoport a választóhoz: a kar bicepszre, tricepszre és alkarra bontva. */
export function groupOf(ex: Exercise): string {
  if (ex.muscle !== 'kar') return ex.muscle
  const ps = patternsOf(ex.name)
  if (ps[0] === 'forearm' || ps[0] === 'grip') return 'alkar'
  if (ps.includes('triceps') || ps.includes('dip')) return 'tricepsz'
  if (ps.includes('biceps')) return 'bicepsz'
  if (ps.includes('forearm') || ps.includes('grip')) return 'alkar'
  return /tricepsz|nyújt|letol|francia|kickback|tolódzkod|gyémánt|szűk/i.test(ex.name) ? 'tricepsz'
    : /csukló|alkar|fogás|függés|szorít|csíp/i.test(ex.name) ? 'alkar' : 'bicepsz'
}

/** A választó csoportjai sorrendben, piktogramhoz tartozó kiemeléssel. */
export const GROUPS: { id: string; label: string; icon?: { view: 'front' | 'back'; zoom: 'upper' | 'lower'; hl: Highlight } }[] = [
  { id: 'mell', label: 'Mell', icon: { view: 'front', zoom: 'upper', hl: { chest: 'primary' } } },
  { id: 'hát', label: 'Hát', icon: { view: 'back', zoom: 'upper', hl: { back: 'primary' } } },
  { id: 'váll', label: 'Váll', icon: { view: 'front', zoom: 'upper', hl: { shoulders: 'primary' } } },
  { id: 'bicepsz', label: 'Bicepsz', icon: { view: 'front', zoom: 'upper', hl: { biceps: 'primary' } } },
  { id: 'tricepsz', label: 'Tricepsz', icon: { view: 'back', zoom: 'upper', hl: { triceps: 'primary' } } },
  { id: 'alkar', label: 'Alkar', icon: { view: 'front', zoom: 'upper', hl: { forearms: 'primary' } } },
  { id: 'láb', label: 'Láb', icon: { view: 'front', zoom: 'lower', hl: { quads: 'primary', calves: 'secondary' } } },
  { id: 'has', label: 'Has', icon: { view: 'front', zoom: 'upper', hl: { abs: 'primary' } } },
  { id: 'kardió', label: 'Kardió' },
  { id: 'egyéb', label: 'Egyéb' },
]

export const EQUIPMENT_ORDER = ['gép', 'kábel', 'kézisúlyzó', 'rúd', 'kettlebell', 'saját testsúly', 'egyéb']

const HOWTO: Partial<Record<PatternId, string>> = {
  squat: 'Guggolás jellegű mozdulat: csípő hátra-le, térd a lábfej irányába, törzs feszes; a sarkon át tolsz fel.',
  hinge: 'Csípőből hajlás egyenes háttal: a csípőt hátratolod, a súly a combhoz közel halad, a farizommal állsz fel.',
  lunge: 'Egylábas mozdulat: lépés után a hátsó térd a talaj felé ereszkedik, az első lábbal tolsz vissza.',
  quad_iso: 'Combfeszítő izolálás: a térd nyújtásával dolgozol, lassú leengedéssel.',
  ham_curl: 'Combhajlító izolálás: a térd hajlításával húzod a sarkat a farizom felé.',
  glute: 'Farizom: csípőnyújtás (emelés vagy hátrarúgás), fent egy pillanatnyi tartással.',
  adductor: 'Combközelítő: a combokat zárod össze ellenállással szemben.',
  calf: 'Vádli: lábujjhegyre emelkedés teljes mozgástartományban, lent kis nyújtással.',
  h_push: 'Vízszintes nyomás: lapocka hátra-le, a súlyt a mellkas magasságából nyomod el magadtól.',
  incline_push: 'Ferde nyomás: döntött padon a felső mellet és az első vállat terheled.',
  chest_fly: 'Tárogatás: enyhén hajlított könyökkel ívben zárod a karokat a mellkas előtt.',
  dip: 'Tolódzkodás: két karon támaszkodva könyökhajlítással ereszkedsz, majd feltolod magad.',
  v_push: 'Vállból nyomás: a súlyt a váll magasságából fej fölé nyomod, törzs feszes.',
  lateral: 'Oldalemelés: enyhén hajlított könyökkel oldalra emeled a karokat vállmagasságig.',
  rear_delt: 'Hátsó váll: a karokat hátrafelé, ívben húzod, a lapockák közelítenek.',
  front_raise: 'Előreemelés: nyújtott karral előre, vállmagasságig emelsz.',
  v_pull: 'Függőleges húzás: felülről lefelé (vagy magad felfelé) húzol, a könyök a csípő felé halad.',
  h_pull: 'Evezés: a súlyt a has felé húzod, a lapockákat összezárod.',
  lat_iso: 'Széles hát izolálás: nyújtott karral, ívben húzod a súlyt a combok felé.',
  shrug: 'Vállvonogatás: a vállakat egyenesen a fül felé emeled.',
  biceps: 'Bicepsz: a könyök hajlításával emeled a súlyt, a felkar mozdulatlan.',
  triceps: 'Tricepsz: a könyök nyújtásával dolgozol, a felkar a helyén marad.',
  forearm: 'Alkar: csuklóhajlítás vagy -forgatás kis súllyal, teljes mozgástartományban.',
  grip: 'Fogáserő: a súlyt vagy a testsúlyodat a lehető legtovább megtartod.',
  core: 'Has: a törzset hajlítod vagy megtartod, a derék nem homorít.',
  core_rot: 'Törzsstabilitás: a forgatásnak vagy kibillentésnek állsz ellen feszes hassal.',
  scap: 'Lapocka: a lapockák kontrollált behúzása és süllyesztése, a hát stabilizálása.',
  full_body: 'Összetett, egész testes mozdulat: láb, törzs és kar együtt dolgozik.',
  cardio: 'Állóképességi edzés: egyenletes vagy intervallumos tempó.',
}

export function howTo(ex: Exercise): string | null {
  const ps = patternsOf(ex.name)
  return ps.length ? HOWTO[ps[0]] ?? null : null
}

const LOWER = ['quads', 'hamstrings', 'glutes', 'calves']
/** Kis ikonhoz: a fő izmok felső- vagy alsótesten vannak-e. */
export function zoomOf(hl: Highlight): 'upper' | 'lower' {
  const prim = Object.entries(hl).filter(([, v]) => v === 'primary').map(([k]) => k)
  return prim.length && prim.filter((m) => LOWER.includes(m)).length * 2 >= prim.length ? 'lower' : 'upper'
}
