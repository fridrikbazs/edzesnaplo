/**
 * Egyszerű, oldalnézeti pálcikaember-rajz a gyakorlat kivitelezéséről:
 * halványan a kiinduló helyzet, élesen a végállás, nyíl a mozgás irányával,
 * az eszköz (rúd, kézisúlyzó, kábel, gép, pad) és a dolgozó izmok zölden.
 * A rajz a mozgásmintából, az eszközből és néhány névből áll össze, így minden
 * gyakorlatnak saját ábrája van.
 */
import type { Highlight } from './BodyMap'
import { targetsOf } from '../lib/anatomy'
import { patternsOf, type PatternId } from '../lib/patterns'
import type { Exercise } from '../lib/types'

type P = [number, number]
interface Pose {
  head: P; sh: P; el: P; ha: P; hip: P; kn: P; ft: P
  el2?: P; ha2?: P; kn2?: P; ft2?: P
  toe?: P; toe2?: P
}
interface Fig {
  a: Pose // kiinduló helyzet (halvány)
  b: Pose // végállás (éles)
  arrow?: { from: P; to: P; bend?: number; both?: boolean }
  props?: string[] // SVG path-ok: pad, rúd, stb.
  anchor?: P // kábel rögzítési pontja
  hold?: boolean // tartás (nincs mozgás)
}

const STAND: Pose = { head: [50, 14], sh: [50, 24], el: [51, 38], ha: [52, 52], hip: [50, 52], kn: [50, 72], ft: [50, 92] }
const at = (base: Pose, patch: Partial<Pose>): Pose => ({ ...base, ...patch })
const SEAT: Pose = { head: [34, 30], sh: [34, 40], el: [40, 52], ha: [46, 60], hip: [36, 66], kn: [56, 66], ft: [56, 90] }
const seatProp = 'M24,70 L60,70 M30,70 L30,94 M56,70 L56,94'
const benchFlat = 'M8,62 L70,62 M14,62 L14,94 M64,62 L64,94'
const LYING: Pose = { head: [12, 55], sh: [22, 58], el: [20, 48], ha: [26, 34], hip: [52, 58], kn: [68, 66], ft: [72, 92] }
const HANG: Pose = { head: [50, 30], sh: [50, 38], el: [50, 27], ha: [50, 16], hip: [50, 64], kn: [52, 80], ft: [48, 94] }
const barTop = 'M30,16 L70,16'

const FIGS: Record<string, Fig> = {
  squat: {
    a: at(STAND, { el: [42, 27], ha: [47, 22] }),
    b: { head: [47, 32], sh: [46, 41], el: [38, 44], ha: [43, 38], hip: [32, 62], kn: [56, 66], ft: [50, 92] },
    arrow: { from: [18, 64], to: [18, 44], both: true },
  },
  hinge: {
    a: at(STAND, { el: [51, 38], ha: [52, 54] }),
    b: { head: [76, 33], sh: [68, 37], el: [67, 50], ha: [66, 62], hip: [44, 52], kn: [48, 72], ft: [50, 92] },
    arrow: { from: [70, 26], to: [52, 14], bend: -6 },
  },
  lunge: {
    a: at(STAND, { kn2: [48, 72], ft2: [46, 92] }),
    b: { head: [48, 27], sh: [48, 37], el: [48, 49], ha: [48, 60], hip: [48, 62], kn: [66, 64], ft: [68, 92], kn2: [38, 86], ft2: [24, 90], toe2: [20, 93] },
    arrow: { from: [84, 48], to: [84, 66], both: true },
  },
  quad_iso: {
    a: SEAT,
    b: at(SEAT, { ft: [78, 62], toe: [80, 56] }),
    arrow: { from: [64, 90], to: [84, 70], bend: 8 },
    props: [seatProp],
  },
  adductor: {
    a: SEAT, b: SEAT,
    arrow: { from: [72, 60], to: [60, 60], both: true },
    props: [seatProp],
  },
  ham_curl: {
    a: { head: [10, 50], sh: [20, 54], el: [16, 64], ha: [10, 68], hip: [48, 56], kn: [70, 56], ft: [90, 56], toe: [92, 50] },
    b: { head: [10, 50], sh: [20, 54], el: [16, 64], ha: [10, 68], hip: [48, 56], kn: [70, 56], ft: [62, 34], toe: [56, 32] },
    arrow: { from: [92, 46], to: [70, 26], bend: -10 },
    props: ['M6,61 L80,61 M12,61 L12,94 M74,61 L74,94'],
  },
  glute: {
    a: { head: [14, 46], sh: [22, 54], el: [30, 66], ha: [40, 74], hip: [44, 76], kn: [64, 64], ft: [66, 90] },
    b: { head: [14, 46], sh: [22, 54], el: [32, 56], ha: [42, 58], hip: [44, 58], kn: [64, 58], ft: [66, 90] },
    arrow: { from: [44, 92], to: [44, 70] },
    props: ['M4,58 L22,58 L22,94 M4,58 L4,94'],
  },
  calf: {
    a: STAND,
    b: at(STAND, { head: [50, 8], sh: [50, 18], el: [51, 32], ha: [52, 46], hip: [50, 46], kn: [50, 66], ft: [50, 86], toe: [55, 92] }),
    arrow: { from: [70, 90], to: [70, 74] },
  },
  h_push: {
    a: at(LYING, { el: [16, 52], ha: [24, 46] }),
    b: LYING,
    arrow: { from: [38, 50], to: [38, 30] },
    props: [benchFlat],
  },
  incline_push: {
    a: { head: [24, 34], sh: [28, 43], el: [20, 50], ha: [32, 40], hip: [46, 66], kn: [64, 64], ft: [66, 92] },
    b: { head: [24, 34], sh: [28, 43], el: [34, 32], ha: [44, 22], hip: [46, 66], kn: [64, 64], ft: [66, 92] },
    arrow: { from: [50, 40], to: [56, 22] },
    props: ['M18,38 L44,72 M40,72 L60,72 M44,72 L44,94'],
  },
  chest_fly: {
    a: at(LYING, { el: [12, 50], ha: [6, 46] }),
    b: LYING,
    arrow: { from: [6, 38], to: [22, 24], bend: -8 },
    props: [benchFlat],
  },
  dip: {
    a: { head: [50, 30], sh: [50, 40], el: [36, 46], ha: [50, 54], hip: [52, 66], kn: [44, 80], ft: [54, 90] },
    b: { head: [50, 16], sh: [50, 26], el: [50, 40], ha: [50, 54], hip: [52, 54], kn: [44, 70], ft: [54, 80] },
    arrow: { from: [74, 70], to: [74, 52] },
    props: ['M38,54 L66,54 M62,54 L62,94'],
  },
  v_push: {
    a: at(STAND, { el: [58, 32], ha: [56, 22] }),
    b: at(STAND, { el: [61, 14], ha: [59, 2] }),
    arrow: { from: [74, 28], to: [74, 8] },
  },
  seated_push: {
    a: { head: [30, 34], sh: [32, 44], el: [36, 54], ha: [46, 44], hip: [34, 70], kn: [54, 70], ft: [56, 92] },
    b: { head: [30, 34], sh: [32, 44], el: [52, 46], ha: [68, 44], hip: [34, 70], kn: [54, 70], ft: [56, 92] },
    arrow: { from: [54, 34], to: [74, 34] },
    props: ['M22,74 L60,74 M24,74 L20,30 M40,74 L40,94'],
  },
  seated_press: {
    a: { head: [34, 32], sh: [34, 42], el: [44, 44], ha: [42, 32], hip: [36, 70], kn: [56, 70], ft: [58, 92] },
    b: { head: [34, 32], sh: [34, 42], el: [42, 24], ha: [40, 8], hip: [36, 70], kn: [56, 70], ft: [58, 92] },
    arrow: { from: [58, 34], to: [58, 12] },
    props: ['M24,74 L62,74 M26,74 L22,26 M44,74 L44,94'],
  },
  lateral: {
    // elölnézet
    a: { head: [50, 14], sh: [50, 24], el: [42, 38], ha: [40, 52], el2: [58, 38], ha2: [60, 52], hip: [50, 52], kn: [45, 72], ft: [44, 92], kn2: [55, 72], ft2: [56, 92], toe: [40, 92], toe2: [60, 92] },
    b: { head: [50, 14], sh: [50, 24], el: [38, 26], ha: [24, 26], el2: [62, 26], ha2: [76, 26], hip: [50, 52], kn: [45, 72], ft: [44, 92], kn2: [55, 72], ft2: [56, 92], toe: [40, 92], toe2: [60, 92] },
    arrow: { from: [34, 50], to: [18, 32], bend: 6 },
  },
  rear_delt: {
    a: at(STAND, { el: [64, 26], ha: [78, 24] }),
    b: at(STAND, { el: [40, 22], ha: [58, 18] }),
    arrow: { from: [80, 34], to: [62, 34] },
  },
  front_raise: {
    a: STAND,
    b: at(STAND, { el: [63, 25], ha: [76, 22] }),
    arrow: { from: [64, 54], to: [84, 30], bend: -8 },
  },
  v_pull: {
    a: { head: [44, 40], sh: [44, 50], el: [46, 30], ha: [48, 12], hip: [44, 74], kn: [64, 74], ft: [64, 92] },
    b: { head: [44, 40], sh: [44, 50], el: [36, 60], ha: [50, 44], hip: [44, 74], kn: [64, 74], ft: [64, 92] },
    arrow: { from: [66, 14], to: [66, 38] },
    props: ['M32,76 L62,76 M36,76 L36,94'],
    anchor: [48, 2],
  },
  pullup: {
    a: HANG,
    b: { head: [52, 8], sh: [50, 22], el: [40, 26], ha: [50, 16], hip: [50, 48], kn: [52, 64], ft: [48, 78] },
    arrow: { from: [74, 62], to: [74, 42] },
    props: [barTop],
  },
  h_pull: {
    a: { head: [30, 40], sh: [32, 50], el: [54, 56], ha: [74, 60], hip: [30, 76], kn: [52, 70], ft: [72, 80] },
    b: { head: [30, 40], sh: [32, 50], el: [24, 60], ha: [46, 64], hip: [30, 76], kn: [52, 70], ft: [72, 80] },
    arrow: { from: [74, 50], to: [52, 50] },
    props: ['M18,79 L44,79 M74,72 L74,90'],
    anchor: [96, 62],
  },
  bent_row: {
    a: { head: [70, 32], sh: [62, 38], el: [62, 52], ha: [62, 64], hip: [38, 52], kn: [44, 72], ft: [46, 92] },
    b: { head: [70, 32], sh: [62, 38], el: [50, 40], ha: [56, 52], hip: [38, 52], kn: [44, 72], ft: [46, 92] },
    arrow: { from: [80, 64], to: [80, 46] },
  },
  lat_iso: {
    a: at(STAND, { head: [54, 15], sh: [52, 25], el: [62, 18], ha: [72, 12] }),
    b: at(STAND, { head: [54, 15], sh: [52, 25], el: [58, 40], ha: [58, 54] }),
    arrow: { from: [80, 18], to: [70, 52], bend: 8 },
    anchor: [84, 2],
  },
  shrug: {
    a: STAND,
    b: at(STAND, { head: [50, 10], sh: [50, 19] }),
    arrow: { from: [68, 30], to: [68, 18] },
  },
  biceps: {
    a: at(STAND, { el: [55, 40], ha: [57, 56] }),
    b: at(STAND, { el: [55, 40], ha: [63, 27] }),
    arrow: { from: [66, 56], to: [68, 32], bend: -8 },
  },
  triceps: {
    a: at(STAND, { el: [57, 40], ha: [68, 30] }),
    b: at(STAND, { el: [57, 40], ha: [62, 56] }),
    arrow: { from: [76, 32], to: [72, 54], bend: -6 },
    anchor: [72, 2],
  },
  forearm: {
    a: at(SEAT, { el: [52, 62], ha: [70, 64] }),
    b: at(SEAT, { el: [52, 62], ha: [70, 56] }),
    arrow: { from: [78, 66], to: [78, 54] },
    props: [seatProp],
  },
  grip: { a: HANG, b: HANG, props: [barTop], hold: true },
  carry: {
    a: STAND,
    b: at(STAND, { el: [51, 38], ha: [52, 54] }),
    arrow: { from: [30, 60], to: [14, 60] },
    hold: false,
  },
  core: {
    a: { head: [16, 82], sh: [26, 84], el: [22, 76], ha: [16, 74], hip: [52, 86], kn: [66, 70], ft: [80, 90] },
    b: { head: [32, 62], sh: [36, 72], el: [30, 64], ha: [26, 60], hip: [52, 86], kn: [66, 70], ft: [80, 90] },
    arrow: { from: [18, 70], to: [30, 52], bend: -6 },
    props: ['M4,92 L96,92'],
  },
  plank: {
    a: { head: [18, 60], sh: [26, 66], el: [26, 80], ha: [34, 82], hip: [58, 70], kn: [74, 76], ft: [90, 82], toe: [92, 86] },
    b: { head: [18, 60], sh: [26, 66], el: [26, 80], ha: [34, 82], hip: [58, 70], kn: [74, 76], ft: [90, 82], toe: [92, 86] },
    hold: true,
    props: ['M4,86 L96,86'],
  },
  pushup: {
    a: { head: [16, 72], sh: [24, 76], el: [32, 74], ha: [26, 88], hip: [56, 80], kn: [72, 84], ft: [90, 86], toe: [92, 89] },
    b: { head: [16, 52], sh: [24, 58], el: [26, 74], ha: [26, 88], hip: [56, 68], kn: [72, 76], ft: [90, 84], toe: [92, 89] },
    arrow: { from: [40, 82], to: [40, 62] },
    props: ['M4,90 L96,90'],
  },
  core_rot: {
    a: at(STAND, { el: [62, 34], ha: [72, 38] }),
    b: at(STAND, { el: [40, 34], ha: [30, 38] }),
    arrow: { from: [72, 28], to: [30, 28], bend: -10 },
  },
  scap: {
    a: HANG,
    b: at(HANG, { head: [50, 26], sh: [50, 34], hip: [50, 60], kn: [52, 76], ft: [48, 90] }),
    arrow: { from: [70, 40], to: [70, 30] },
    props: [barTop],
  },
  full_body: {
    a: { head: [47, 32], sh: [46, 41], el: [56, 44], ha: [54, 36], hip: [32, 62], kn: [56, 66], ft: [50, 92] },
    b: at(STAND, { el: [61, 14], ha: [59, 2] }),
    arrow: { from: [76, 60], to: [76, 14] },
  },
  run: {
    a: { head: [52, 14], sh: [50, 24], el: [40, 34], ha: [46, 44], el2: [60, 34], ha2: [66, 26], hip: [48, 52], kn: [62, 64], ft: [56, 82], kn2: [40, 70], ft2: [26, 76] },
    b: { head: [52, 14], sh: [50, 24], el: [40, 34], ha: [46, 44], el2: [60, 34], ha2: [66, 26], hip: [48, 52], kn: [62, 64], ft: [56, 82], kn2: [40, 70], ft2: [26, 76] },
    arrow: { from: [70, 92], to: [92, 92] },
  },
  bike: {
    a: { head: [52, 26], sh: [46, 34], el: [60, 42], ha: [70, 46], hip: [30, 50], kn: [50, 56], ft: [46, 78], kn2: [42, 66], ft2: [36, 82] },
    b: { head: [52, 26], sh: [46, 34], el: [60, 42], ha: [70, 46], hip: [30, 50], kn: [50, 56], ft: [46, 78], kn2: [42, 66], ft2: [36, 82] },
    arrow: { from: [32, 90], to: [56, 90], bend: 8 },
    props: ['M24,52 L34,52 M30,52 L42,80 L70,48 M42,80 m-12,0 a12,12 0 1,0 24,0 a12,12 0 1,0 -24,0'],
  },
  swim: {
    a: { head: [80, 50], sh: [72, 52], el: [84, 44], ha: [94, 48], el2: [64, 60], ha2: [56, 62], hip: [44, 54], kn: [28, 52], ft: [12, 56], kn2: [28, 56], ft2: [14, 50] },
    b: { head: [80, 50], sh: [72, 52], el: [84, 44], ha: [94, 48], el2: [64, 60], ha2: [56, 62], hip: [44, 54], kn: [28, 52], ft: [12, 56], kn2: [28, 56], ft2: [14, 50] },
    arrow: { from: [40, 74], to: [70, 74] },
    props: ['M4,46 Q12,42 20,46 T36,46 M60,46 Q68,42 76,46 T96,46'],
  },
  jump: {
    a: at(STAND, { hip: [46, 60], sh: [48, 32], head: [49, 22], kn: [58, 72], el: [44, 44], ha: [40, 54] }),
    b: at(STAND, { head: [50, 4], sh: [50, 14], el: [56, 6], ha: [58, 0], hip: [50, 42], kn: [50, 62], ft: [50, 80] }),
    arrow: { from: [74, 80], to: [74, 54] },
  },
}

const MUSCLE_FALLBACK: Record<string, string> = {
  mell: 'h_push', hát: 'h_pull', váll: 'v_push', kar: 'biceps', láb: 'squat', has: 'core', kardió: 'run', egyéb: 'full_body',
}

/** Melyik rajz illik a gyakorlathoz (névből, mozgásmintából, eszközből). */
export function figureKey(ex: Exercise): string {
  const n = ex.name.toLowerCase()
  if (/fekvőtámasz/.test(n) && !/kézenállás/.test(n)) return 'pushup'
  if (/plank|hollow|falnál ülés|l-ülés/.test(n)) return 'plank'
  if (/farmer|hordás/.test(n)) return 'carry'
  if (/futás|futópad|gyalog|túráz|séta|lépcső|elliptikus/.test(n)) return 'run'
  if (/bicikli|kerékpár|air bike/.test(n)) return 'bike'
  if (/úszás/.test(n)) return 'swim'
  if (/ugrókötél|ugró|box jump|dobozra|burpee|jumping/.test(n)) return 'jump'
  if (/evezőpad|skierg/.test(n)) return 'h_pull'
  if (/húzódzkod|állúhúzás|függés|lapockahúzás/.test(n) && !/gép|ausztrál/.test(n)) return /lapocka|aktív/.test(n) ? 'scap' : /függés/.test(n) ? 'grip' : 'pullup'
  if (/lábemelés függésben|térdemelés függésben|ablaktörlő/.test(n)) return 'grip'
  const ps = patternsOf(ex.name)
  const p: PatternId | undefined = ps[0]
  if (p === 'h_pull' && (ex.equipment === 'rúd' || ex.equipment === 'kézisúlyzó' || ex.equipment === 'kettlebell') && !/mellkastámaszos/.test(n)) return 'bent_row'
  if (p === 'cardio') return 'run'
  if (ex.equipment === 'gép' && (p === 'h_push' || p === 'incline_push' || p === 'chest_fly')) return 'seated_push'
  if (ex.equipment === 'gép' && p === 'v_push') return 'seated_press'
  if (p && FIGS[p]) return p
  return MUSCLE_FALLBACK[ex.muscle] ?? 'full_body'
}

const ZINC = '#a1a1aa'
const COL = { primary: '#34d399', secondary: '#2f8f6c' }

function segColor(hl: Highlight, ...ms: (keyof Highlight)[]) {
  if (ms.some((m) => hl[m] === 'primary')) return COL.primary
  if (ms.some((m) => hl[m] === 'secondary')) return COL.secondary
  return ZINC
}

function Body({ p, hl, ghost }: { p: Pose; hl: Highlight; ghost?: boolean }) {
  const line = (a: P, b: P, c: string, w = 3.6) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={ghost ? '#3f3f46' : c} strokeWidth={ghost ? 2 : w} strokeLinecap="round" />
  const torso = segColor(hl, 'chest', 'back', 'abs')
  const upper = segColor(hl, 'biceps', 'triceps')
  const fore = segColor(hl, 'forearms')
  const thigh = segColor(hl, 'quads', 'hamstrings', 'glutes')
  const shin = segColor(hl, 'calves')
  const toe = p.toe ?? [p.ft[0] + 5, p.ft[1] + 1]
  return (
    <g opacity={ghost ? 0.9 : 1}>
      {p.kn2 && p.ft2 && <>{line(p.hip, p.kn2, thigh)}{line(p.kn2, p.ft2, shin)}{line(p.ft2, p.toe2 ?? [p.ft2[0] + 5, p.ft2[1] + 1], ZINC, 2.6)}</>}
      {p.el2 && p.ha2 && <>{line(p.sh, p.el2, upper)}{line(p.el2, p.ha2, fore)}</>}
      {line(p.sh, p.hip, torso, 4.6)}
      {line(p.hip, p.kn, thigh)}
      {line(p.kn, p.ft, shin)}
      {line(p.ft, toe, ZINC, 2.6)}
      {line(p.sh, p.el, upper)}
      {line(p.el, p.ha, fore)}
      {!ghost && hl.shoulders && <circle cx={p.sh[0]} cy={p.sh[1]} r="3.4" fill={COL[hl.shoulders]} />}
      <circle cx={p.head[0]} cy={p.head[1]} r="5.6" fill={ghost ? 'none' : '#0b0b0c'} stroke={ghost ? '#3f3f46' : ZINC} strokeWidth={ghost ? 1.6 : 2.4} />
    </g>
  )
}

/** Eszköz a kézben (vagy kábel a rögzítési pontig). */
function Gear({ ex, p, anchor, ghost, hands2 }: { ex: Exercise; p: Pose; anchor?: P; ghost?: boolean; hands2?: boolean }) {
  const c = ghost ? '#3f3f46' : '#e4e4e7'
  const hands: P[] = [p.ha, ...(hands2 && p.ha2 ? [p.ha2] : [])]
  switch (ex.equipment) {
    case 'rúd':
      return <>{hands.map((h, i) => <circle key={i} cx={h[0]} cy={h[1]} r="6.5" fill="none" stroke={c} strokeWidth="2.2" />)}</>
    case 'kézisúlyzó':
      return <>{hands.map((h, i) => <g key={i} stroke={c} strokeWidth="2" fill={ghost ? 'none' : '#e4e4e7'}><rect x={h[0] - 5} y={h[1] - 2} width="3" height="4" rx="1" /><rect x={h[0] + 2} y={h[1] - 2} width="3" height="4" rx="1" /></g>)}</>
    case 'kettlebell':
      return <>{hands.map((h, i) => <g key={i} stroke={c} strokeWidth="2" fill="none"><circle cx={h[0]} cy={h[1] + 5} r="4" /><path d={`M${h[0] - 2.5},${h[1] + 2} Q${h[0]},${h[1] - 3} ${h[0] + 2.5},${h[1] + 2}`} /></g>)}</>
    case 'kábel':
      if (!anchor) return null
      return <>
        <line x1={p.ha[0]} y1={p.ha[1]} x2={anchor[0]} y2={anchor[1]} stroke={ghost ? '#3f3f46' : '#71717a'} strokeWidth="1.2" strokeDasharray={ghost ? '2 2' : undefined} />
        {!ghost && <circle cx={anchor[0]} cy={anchor[1]} r="2.6" fill="none" stroke="#71717a" strokeWidth="1.4" />}
      </>
    default:
      return null
  }
}

function cableAnchor(f: Fig): P {
  if (f.anchor) return f.anchor
  const dx = f.a.ha[0] - f.b.ha[0], dy = f.a.ha[1] - f.b.ha[1]
  const len = Math.hypot(dx, dy) || 1
  const k = 26 / len
  return [Math.max(3, Math.min(97, f.a.ha[0] + dx * k)), Math.max(3, Math.min(97, f.a.ha[1] + dy * k))]
}

export default function ExerciseFigure({ ex, className = 'h-11 w-11', detailed = false }: { ex: Exercise; className?: string; detailed?: boolean }) {
  const key = figureKey(ex)
  const f = FIGS[key] ?? FIGS.full_body
  const hl = targetsOf(ex)
  const anchor = ex.equipment === 'kábel' ? cableAnchor(f) : undefined
  const two = key === 'lateral'
  const ar = f.arrow
  const id = `arw-${detailed ? 'd' : 's'}`
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={`${ex.name} kivitelezése`}>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 Z" fill="#f4f4f5" />
        </marker>
      </defs>
      {(f.props ?? []).map((d, i) => <path key={i} d={d} fill="none" stroke="#52525b" strokeWidth="2" strokeLinecap="round" />)}
      {ex.equipment === 'gép' && <g stroke="#52525b" strokeWidth="1.4" fill="none"><rect x="86" y="18" width="10" height="74" rx="1.5" />{[30, 40, 50, 60, 70, 80].map((y) => <line key={y} x1="86" y1={y} x2="96" y2={y} />)}</g>}
      {!f.hold && <><Body p={f.a} hl={hl} ghost /><Gear ex={ex} p={f.a} anchor={anchor} ghost hands2={two} /></>}
      <Body p={f.b} hl={hl} />
      <Gear ex={ex} p={f.b} anchor={anchor} hands2={two} />
      {ar && (
        <path
          d={`M${ar.from[0]},${ar.from[1]} Q${(ar.from[0] + ar.to[0]) / 2 + (ar.bend ?? 0)},${(ar.from[1] + ar.to[1]) / 2 + (ar.bend ?? 0)} ${ar.to[0]},${ar.to[1]}`}
          fill="none" stroke="#f4f4f5" strokeWidth={detailed ? 1.6 : 2.2} strokeLinecap="round" markerEnd={`url(#${id})`} markerStart={ar.both ? `url(#${id})` : undefined}
        />
      )}
      {f.hold && <g stroke="#f4f4f5" strokeWidth="1.6" fill="none"><circle cx="82" cy="78" r="7" /><path d="M82,74 L82,78 L85,80" /></g>}
    </svg>
  )
}
