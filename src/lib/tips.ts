/**
 * Technikai tippek: mire figyelj (2–4 pont), gyakori hibák, légzés. Mozgásminta szerint,
 * a legfontosabb alapgyakorlatoknál saját, pontosabb leírással.
 */
import { patternsOf, type PatternId } from './patterns'
import type { Exercise } from './types'

export interface Tips { cues: string[]; mistakes: string[]; breath?: string }

const BRACE = 'Lent vegyél levegőt és feszítsd meg a hasat, a nehéz szakasz után fújd ki.'
const EXHALE = 'Az erőkifejtésnél fújd ki, leengedéskor vegyél levegőt.'

const BY_PATTERN: Partial<Record<PatternId, Tips>> = {
  squat: {
    cues: ['Lábfej vállszélesen, enyhén kifelé fordítva.', 'Csípő hátra és le, térd a lábujjak irányába.', 'Egész talppal tolj, a mellkas maradjon nyitott.'],
    mistakes: ['Befelé dőlő térd.', 'Felemelkedő sarok.', 'Lekerekedő derék az alsó ponton.'],
    breath: BRACE,
  },
  hinge: {
    cues: ['A mozgás a csípőből indul: told hátra, mintha ajtót csuknál a fenekeddel.', 'A súly végig a combodhoz közel halad.', 'Egyenes, semleges hát, a fej a gerinc folytatása.'],
    mistakes: ['Görbe hát.', 'Guggolássá váló mozdulat (túl sok térdhajlítás).', 'Hátradőlés a tetején.'],
    breath: BRACE,
  },
  lunge: {
    cues: ['Elég hosszú lépés, hogy mindkét térd kb. 90°-ban hajoljon.', 'A törzs egyenes, a súly az első lábon.', 'Az első sarkon át tolj vissza.'],
    mistakes: ['Befelé bicsakló első térd.', 'Rövid lépés, a térd messze a lábujjak elé megy.'],
    breath: EXHALE,
  },
  quad_iso: { cues: ['A gép forgáspontja egy vonalban legyen a térddel.', 'Fent egy pillanatnyi tartás, lassan engedd vissza.'], mistakes: ['Lendítés.', 'Túl nagy súly félmozdulattal.'], breath: EXHALE },
  ham_curl: { cues: ['A csípő végig maradjon a padon.', 'Lassú, 2–3 mp-es leengedés.'], mistakes: ['Felemelkedő csípő.', 'Rántás a mozdulat elején.'], breath: EXHALE },
  glute: {
    cues: ['Állad húzd be, a bordák maradjanak lent.', 'Fent szorítsd meg a farizmot 1 mp-ig.', 'A sípcsont fent nagyjából függőleges.'],
    mistakes: ['Homorítás a derékból a csípőnyújtás helyett.', 'Túl közel vagy túl messze lévő lábfej.'],
    breath: EXHALE,
  },
  adductor: { cues: ['Lassan zárd, lassan nyiss, a hát a támlán.', 'Csak fájdalommentes nyitásig.'], mistakes: ['Rántás a nyitott helyzetből.'], breath: EXHALE },
  front_raise: { cues: ['Vállmagasságig emelj, enyhén hajlított könyökkel.', 'A törzs mozdulatlan.'], mistakes: ['Hátradőlés, lendítés.'], breath: EXHALE },
  scap: { cues: ['Csak a lapocka mozog: le és hátra, a kar nyújtva marad.', 'Rövid tartás fent.'], mistakes: ['Könyökhajlítás.'], breath: EXHALE },
  back_ext: { cues: ['A csípőből hajolj, a hát semleges.', 'Fent csak a test egyenesébe emelkedj, ne homoríts.'], mistakes: ['Túlnyújtás a derékban.', 'Lendítés.'], breath: EXHALE },
  calf: { cues: ['Teljes mozgástartomány: lent nyújtás, fent tartás.', 'Lassan, rugózás nélkül.'], mistakes: ['Pattogtatás az alsó ponton.', 'Félmozdulatok túl nagy súllyal.'] },
  h_push: {
    cues: ['Lapocka hátra-le, mintha a zsebedbe tennéd.', 'Könyök kb. 45°-ban a törzshöz képest.', 'A rúd a mellkas alsó részéhez érkezik, lábbal stabilan tolsz a talajba.'],
    mistakes: ['Széttárt (90°-os) könyök: vállat terheli.', 'A rúd lepattintása a mellkasról.', 'Felemelkedő fenék.'],
    breath: 'Leengedés előtt vegyél levegőt és tartsd bent, a nehéz ponton túl fújd ki.',
  },
  incline_push: { cues: ['30–45°-os pad, ennél meredekebb már vállnyomás.', 'Lapocka hátra-le, a súly a felső mellkas fölé érkezik.'], mistakes: ['Túl meredek pad.', 'Túl széles könyök.'], breath: EXHALE },
  chest_fly: { cues: ['Enyhén hajlított, rögzített könyök.', 'Nagy ívben nyiss, az ölelő mozdulatnál szorítsd a mellet.'], mistakes: ['Könyökhajlítással nyomássá alakul.', 'Túl mély nyújtás nagy súllyal.'], breath: EXHALE },
  dip: { cues: ['Enyhe előredőlés = több mell, egyenes törzs = több tricepsz.', 'Lefelé addig menj, amíg a váll kényelmes.'], mistakes: ['Túl mélyre engedés fájó vállal.', 'Előreeső váll.'], breath: EXHALE },
  v_push: {
    cues: ['Feszes has és farizom, ne homoríts.', 'A súly egyenesen a fej fölé megy, a fej fent kicsit előre „bújik”.', 'A csukló a könyök fölött.'],
    mistakes: ['Hátradőlés, homorítás.', 'Túl széles könyök.'],
    breath: BRACE,
  },
  lateral: { cues: ['A könyök vezet, enyhén hajlítva.', 'Csak vállmagasságig emelj, lassan engedd le.'], mistakes: ['Lendítés a törzzsel.', 'Vállvonogatás közben.'], breath: EXHALE },
  rear_delt: { cues: ['Kis súly, sok ismétlés.', 'Kifelé húzz, ne hátra, a lapocka ne zárjon teljesen.'], mistakes: ['Túl nagy súly, a hát dolgozik helyette.'], breath: EXHALE },
  v_pull: {
    cues: ['Indítás a lapockával: le és hátra.', 'A könyököt húzd a bordák felé.', 'Fent teljes nyújtás, de feszes vállal.'],
    mistakes: ['Lendítés, rugózás.', 'Félmozdulat (nem engedsz ki fent).', 'Előreeső, felhúzott váll.'],
    breath: EXHALE,
  },
  h_pull: {
    cues: ['Mellkas kint, hát egyenes.', 'A könyököt húzd hátra a csípő felé.', 'Hátul szorítsd össze a lapockákat 1 mp-ig.'],
    mistakes: ['Rángatás a törzzsel.', 'Kerek hát.', 'Csak a karral húzás.'],
    breath: EXHALE,
  },
  lat_iso: { cues: ['Nyújtott, enyhén hajlított kar.', 'A széles hátizommal húzz a combod felé.'], mistakes: ['Könyökhajlítás, ami lehúzássá alakítja.'] },
  shrug: { cues: ['Egyenesen fel a fülek felé, fent tartás.', 'Ne körözz a vállal.'], mistakes: ['Körkörös mozdulat.', 'Túl nagy súly, mini mozgással.'] },
  biceps: { cues: ['A könyök a törzs mellett marad.', 'Lassan engedd le, teljes nyújtásig.'], mistakes: ['Lendítés a derékkal.', 'Előrecsúszó könyök.'], breath: EXHALE },
  triceps: { cues: ['A könyök rögzített, csak az alkar mozog.', 'Teljes nyújtás, a végén szorítsd meg.'], mistakes: ['Szétnyíló könyök.', 'A váll is besegít.'], breath: EXHALE },
  forearm: { cues: ['Kis mozgástartomány, lassú, kontrollált tempó.', 'Az alkar támaszkodjon.'], mistakes: ['Túl nagy súly rántással.'] },
  grip: { cues: ['Aktív váll: ne lógj „bele” a vállízületbe.', 'Szorítsd erősen, egyenletesen lélegezz.'], mistakes: ['Lazán lógó váll.', 'Visszatartott levegő.'] },
  core: { cues: ['A bordák lefelé, a medence enyhén befelé billentve.', 'Lassú, kontrollált mozdulat.'], mistakes: ['Homorú derék.', 'A nyak húzása a kézzel.'], breath: 'Végig egyenletesen lélegezz, ne tartsd vissza.' },
  core_rot: { cues: ['A forgás a törzsből jön, a csípő stabil.', 'Lassan, kontrollal.'], mistakes: ['Lendület a karokból.'] },
  carry: { cues: ['Egyenes, magas tartás, feszes has.', 'Rövid, gyors lépések.'], mistakes: ['Oldalra dőlés a súly felé.'] },
  full_body: { cues: ['Előbb a technika, csak utána a tempó.', 'Robbanékony csípőnyújtás, a karral csak vezetsz.'], mistakes: ['Fáradtan romló technika: ilyenkor állj meg.'], breath: BRACE },
  cardio_run: {
    cues: ['Rövid, gyors lépések (kb. 170–180 lépés/perc), a talp a test alá érkezik.', 'Laza váll, a kar előre-hátra leng.', 'A könnyű futás tényleg legyen könnyű: tudj közben beszélni.'],
    mistakes: ['Túl hosszú lépés, sarokra érkezés messze a test előtt.', 'Minden futás túl gyorsan.', 'Hirtelen, nagy táv-növelés (heti +10% a határ).'],
    breath: 'Ritmusos légzés, pl. 3 lépés be, 2 lépés ki. Ha nem megy, lassíts.',
  },
}

const BY_NAME: Record<string, Tips> = {
  'Felhúzás': {
    cues: ['A rúd a lábközép fölött, a sípcsont szinte hozzáér.', 'Feszítsd meg a hátat („hónaljjal hajlítsd a rudat”), mielőtt elindul.', 'Tolj a lábbal a talajba, a rúd végig a lábadon csúszik fel.', 'Fent egyenesen állj, ne dőlj hátra.'],
    mistakes: ['Kerekedő derék.', 'Előbb emelkedő csípő, mint a váll.', 'Rántás laza karral.'],
    breath: BRACE,
  },
  'Guggolás (rúd)': {
    cues: ['A rúd a csuklyás izmon (magas) vagy kicsit lejjebb (alacsony) feküdjön.', 'Csípő hátra-le, térd kifelé, a súly a talp közepén.', 'Legalább addig menj, amíg a combtő a térd vonalába ér, ha a hát egyenes marad.'],
    mistakes: ['Befelé dőlő térd felálláskor.', 'Előredőlő törzs („jó reggelt” guggolás).', 'Felemelkedő sarok.'],
    breath: BRACE,
  },
  'Fekvenyomás': BY_PATTERN.h_push!,
  'Húzódzkodás': {
    cues: ['Indítsd a lapockával, aztán a könyököt húzd a bordák felé.', 'Az áll a rúd fölé érjen, lent teljesen nyújts.', 'Feszes has, keresztezett vagy egyenes láb.'],
    mistakes: ['Kipping/lendítés.', 'Félmozdulat.', 'Felhúzott váll a fülek mellett.'],
    breath: EXHALE,
  },
  'Kopenhágai plank': {
    cues: ['A felső láb a padon (térd vagy boka), az alsó láb lóg vagy a padot alulról érinti.', 'A test egy vonalban, a csípő fent.'],
    mistakes: ['Leeső csípő.', 'Előre-hátra dőlés.'],
    breath: 'Egyenletesen lélegezz.',
  },
  'Plank': {
    cues: ['Könyök a váll alatt, a test egy egyenes vonal.', 'Szorítsd a farizmot, a köldököt húzd be.'],
    mistakes: ['Leeső csípő.', 'Túl magasra emelt fenék.'],
    breath: 'Egyenletesen lélegezz, ne tartsd vissza.',
  },
}

/** Tippek egy gyakorlathoz (saját vagy mozgásminta szerinti). */
export function tipsFor(ex: Exercise): Tips | null {
  if (BY_NAME[ex.name]) return BY_NAME[ex.name]
  const ps = patternsOf(ex.name)
  for (const p of ps) if (BY_PATTERN[p]) return BY_PATTERN[p]!
  if (/futás|futópad/i.test(ex.name)) return BY_PATTERN.cardio_run!
  return null
}
