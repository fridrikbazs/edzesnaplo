/**
 * Pálcikaember-rajzok adatai: minden mozdulathoz egy kiinduló (a) és egy végállás (b),
 * nyíl, kellékek (pad, rúd, doboz, fal) és opcionális kábel-rögzítés.
 * Koordináták: 100×100-as rács, a talaj y≈92, az alak jobbra néz (kivéve az elölnézeteket).
 */
export type P = [number, number]
export interface Pose {
  head: P; sh: P; el: P; ha: P; hip: P; kn: P; ft: P
  el2?: P; ha2?: P; kn2?: P; ft2?: P
  toe?: P; toe2?: P
}
export interface Fig {
  a: Pose
  b: Pose
  arrow?: { from: P; to: P; bend?: number; both?: boolean }
  props?: string[]
  anchor?: P
  cableFrom?: 'ha' | 'ft2'
  hold?: boolean
  hand?: 'ball' | 'wheel' | 'band' | 'plate' | 'rope' | 'landmine'
}

const STAND: Pose = { head: [50, 14], sh: [50, 24], el: [51, 38], ha: [52, 52], hip: [50, 52], kn: [50, 72], ft: [50, 92] }
const at = (base: Pose, patch: Partial<Pose>): Pose => ({ ...base, ...patch })
const same = (p: Pose) => ({ a: p, b: p })
const SEAT: Pose = { head: [34, 30], sh: [34, 40], el: [40, 52], ha: [46, 60], hip: [36, 66], kn: [56, 66], ft: [56, 90] }
const LYING: Pose = { head: [12, 55], sh: [22, 58], el: [20, 46], ha: [24, 32], hip: [52, 58], kn: [68, 66], ft: [72, 92] }
const HANG: Pose = { head: [50, 30], sh: [50, 38], el: [50, 27], ha: [50, 16], hip: [50, 64], kn: [52, 80], ft: [48, 94] }
const FRONT: Pose = { head: [50, 14], sh: [50, 24], el: [42, 38], ha: [40, 52], el2: [58, 38], ha2: [60, 52], hip: [50, 52], kn: [45, 72], ft: [44, 92], kn2: [55, 72], ft2: [56, 92], toe: [40, 92], toe2: [60, 92] }
const SQUAT_LOW: Pose = { head: [47, 32], sh: [46, 41], el: [38, 44], ha: [43, 38], hip: [32, 62], kn: [56, 66], ft: [50, 92] }
const DL_START: Pose = { head: [66, 34], sh: [58, 40], el: [57, 54], ha: [56, 70], hip: [38, 60], kn: [56, 70], ft: [48, 92] }
const BENT: Pose = { head: [70, 32], sh: [62, 38], el: [62, 52], ha: [62, 64], hip: [38, 52], kn: [44, 72], ft: [46, 92] }
const PLANK_HI: Pose = { head: [16, 52], sh: [24, 58], el: [24, 74], ha: [24, 90], hip: [56, 68], kn: [72, 78], ft: [90, 86], toe: [92, 90] }
const PUSH_LOW: Pose = { head: [16, 74], sh: [24, 78], el: [34, 76], ha: [24, 90], hip: [56, 82], kn: [72, 86], ft: [90, 88], toe: [92, 90] }
const SUPINE: { head: P; sh: P; hip: P } = { head: [12, 84], sh: [22, 86], hip: [50, 87] }
const KNEEL = { kn: [40, 90] as P, ft: [22, 90] as P, toe: [18, 92] as P }

const floor = 'M2,93 L98,93'
const seatProp = 'M24,70 L60,70 M30,70 L30,94 M56,70 L56,94'
const benchFlat = 'M8,62 L70,62 M14,62 L14,94 M64,62 L64,94'
const barTop = 'M30,16 L70,16'
const boxProp = 'M58,94 L58,72 L84,72 L84,94'

export const FIGS: Record<string, Fig> = {
  // ---------------- láb ----------------
  squat: { a: at(STAND, { el: [42, 27], ha: [47, 22] }), b: SQUAT_LOW, arrow: { from: [18, 64], to: [18, 44], both: true } },
  front_squat: {
    a: at(STAND, { el: [60, 30], ha: [56, 24] }),
    b: { ...SQUAT_LOW, head: [45, 30], sh: [44, 40], el: [56, 44], ha: [52, 38] },
    arrow: { from: [18, 64], to: [18, 44], both: true },
  },
  sumo_squat: {
    a: STAND,
    b: { ...SQUAT_LOW, head: [44, 32], sh: [44, 42], el: [44, 56], ha: [44, 70] },
    arrow: { from: [18, 64], to: [18, 44], both: true },
  },
  bw_squat: {
    a: at(STAND, { el: [63, 25], ha: [76, 26] }),
    b: { ...SQUAT_LOW, el: [58, 42], ha: [72, 42] },
    arrow: { from: [18, 64], to: [18, 44], both: true },
  },
  hack_squat: {
    a: { head: [40, 12], sh: [42, 22], el: [50, 22], ha: [54, 18], hip: [48, 50], kn: [52, 70], ft: [56, 90] },
    b: { head: [28, 40], sh: [32, 48], el: [40, 48], ha: [44, 44], hip: [40, 72], kn: [62, 66], ft: [56, 90] },
    arrow: { from: [80, 50], to: [80, 70], both: true },
    props: ['M24,32 L48,92', 'M50,94 L70,90'],
  },
  leg_press: {
    a: { head: [10, 48], sh: [16, 58], el: [22, 70], ha: [30, 76], hip: [28, 78], kn: [44, 54], ft: [60, 62] },
    b: { head: [10, 48], sh: [16, 58], el: [22, 70], ha: [30, 76], hip: [28, 78], kn: [52, 64], ft: [74, 48] },
    arrow: { from: [64, 74], to: [82, 58] },
    props: ['M4,42 L26,82 L44,82 M36,82 L36,94', 'M70,38 L82,58'],
  },
  leg_press_calf: {
    a: { head: [10, 48], sh: [16, 58], el: [22, 70], ha: [30, 76], hip: [28, 78], kn: [52, 64], ft: [74, 48], toe: [80, 50] },
    b: { head: [10, 48], sh: [16, 58], el: [22, 70], ha: [30, 76], hip: [28, 78], kn: [52, 64], ft: [74, 48], toe: [78, 42] },
    arrow: { from: [86, 54], to: [84, 40] },
    props: ['M4,42 L26,82 L44,82 M36,82 L36,94'],
  },
  pistol: {
    a: at(STAND, { kn2: [58, 66], ft2: [70, 70], el: [62, 30], ha: [74, 30] }),
    b: { head: [52, 34], sh: [50, 44], el: [62, 44], ha: [76, 44], hip: [38, 70], kn: [58, 72], ft: [50, 92], kn2: [58, 74], ft2: [80, 74], toe2: [84, 70] },
    arrow: { from: [20, 52], to: [20, 72], both: true },
  },
  lunge: {
    a: at(STAND, { kn2: [48, 72], ft2: [46, 92] }),
    b: { head: [48, 27], sh: [48, 37], el: [48, 49], ha: [48, 60], hip: [48, 62], kn: [66, 64], ft: [68, 92], kn2: [38, 86], ft2: [24, 90], toe2: [20, 93] },
    arrow: { from: [84, 48], to: [84, 66], both: true },
  },
  lunge_back: {
    a: at(STAND, { kn2: [48, 72], ft2: [46, 92] }),
    b: { head: [56, 27], sh: [56, 37], el: [56, 49], ha: [56, 60], hip: [54, 62], kn: [70, 64], ft: [72, 92], kn2: [44, 86], ft2: [28, 90], toe2: [24, 93] },
    arrow: { from: [40, 70], to: [22, 78] },
  },
  bulgarian: {
    a: { head: [52, 16], sh: [52, 26], el: [52, 40], ha: [52, 54], hip: [50, 52], kn: [60, 72], ft: [62, 92], kn2: [40, 66], ft2: [24, 62], toe2: [20, 60] },
    b: { head: [50, 30], sh: [50, 40], el: [50, 52], ha: [50, 64], hip: [48, 66], kn: [66, 70], ft: [64, 92], kn2: [36, 84], ft2: [24, 62], toe2: [20, 60] },
    arrow: { from: [84, 48], to: [84, 68], both: true },
    props: ['M6,64 L30,64 M10,64 L10,94 M26,64 L26,94'],
  },
  lateral_lunge: {
    a: FRONT,
    b: { head: [42, 28], sh: [42, 38], el: [36, 50], ha: [40, 60], el2: [48, 50], ha2: [46, 60], hip: [44, 60], kn: [28, 72], ft: [22, 92], kn2: [62, 76], ft2: [78, 92], toe: [18, 92], toe2: [82, 92] },
    arrow: { from: [40, 8], to: [24, 8] },
  },
  step_up: {
    a: { ...STAND, head: [44, 14], sh: [44, 24], el: [45, 38], ha: [46, 52], hip: [44, 52], kn: [44, 72], ft: [44, 92], kn2: [60, 56], ft2: [64, 72] },
    b: { head: [68, 4], sh: [68, 14], el: [69, 28], ha: [70, 42], hip: [68, 42], kn: [70, 60], ft: [70, 78], kn2: [58, 58], ft2: [52, 72] },
    arrow: { from: [36, 40], to: [56, 18], bend: -6 },
    props: ['M58,94 L58,78 L84,78 L84,94'],
  },
  quad_iso: {
    a: SEAT,
    b: at(SEAT, { ft: [78, 62], toe: [80, 56] }),
    arrow: { from: [64, 90], to: [84, 70], bend: 8 },
    props: [seatProp],
  },
  sissy: {
    a: at(STAND, { el: [60, 32], ha: [72, 34] }),
    b: { head: [34, 34], sh: [38, 42], el: [56, 40], ha: [72, 40], hip: [50, 64], kn: [66, 78], ft: [54, 90], toe: [60, 92] },
    arrow: { from: [24, 30], to: [24, 50], both: true },
    props: ['M76,30 L76,94'],
  },
  wall_sit: {
    ...same({ head: [26, 30], sh: [26, 40], el: [32, 52], ha: [42, 60], hip: [26, 64], kn: [50, 64], ft: [50, 92] }),
    hold: true,
    props: ['M20,4 L20,94', floor],
  },
  hinge: {
    a: at(STAND, { el: [51, 38], ha: [52, 54] }),
    b: { head: [76, 33], sh: [68, 37], el: [67, 50], ha: [66, 62], hip: [44, 52], kn: [48, 72], ft: [50, 92] },
    arrow: { from: [70, 26], to: [52, 14], bend: -6 },
  },
  deadlift: {
    a: DL_START,
    b: at(STAND, { el: [51, 38], ha: [52, 54] }),
    arrow: { from: [80, 74], to: [80, 50] },
  },
  rack_pull: {
    a: { head: [70, 32], sh: [62, 38], el: [61, 50], ha: [60, 62], hip: [42, 56], kn: [52, 72], ft: [50, 92] },
    b: at(STAND, { el: [51, 38], ha: [52, 54] }),
    arrow: { from: [84, 64], to: [84, 48] },
    props: ['M68,68 L80,68 M74,68 L74,94'],
  },
  single_leg_rdl: {
    a: at(STAND, { kn2: [48, 72], ft2: [46, 90] }),
    b: { head: [76, 40], sh: [68, 44], el: [67, 56], ha: [66, 68], hip: [46, 52], kn: [48, 72], ft: [50, 92], kn2: [28, 52], ft2: [10, 52], toe2: [8, 56] },
    arrow: { from: [72, 30], to: [56, 16], bend: -6 },
  },
  good_morning: {
    a: at(STAND, { el: [42, 27], ha: [47, 22] }),
    b: { head: [78, 36], sh: [70, 40], el: [62, 40], ha: [68, 34], hip: [44, 52], kn: [47, 72], ft: [50, 92] },
    arrow: { from: [72, 26], to: [54, 12], bend: -6 },
  },
  kb_swing: {
    a: { head: [68, 38], sh: [60, 42], el: [52, 54], ha: [46, 64], hip: [38, 56], kn: [50, 72], ft: [48, 92] },
    b: at(STAND, { el: [63, 30], ha: [76, 34] }),
    arrow: { from: [52, 80], to: [86, 40], bend: 14 },
  },
  pull_through: {
    a: { head: [26, 36], sh: [34, 40], el: [40, 54], ha: [46, 66], hip: [58, 52], kn: [54, 72], ft: [52, 92] },
    b: at(STAND, { head: [50, 14], el: [50, 38], ha: [52, 54] }),
    arrow: { from: [28, 26], to: [46, 12], bend: -6 },
    anchor: [96, 88],
  },
  hyperext: {
    a: { head: [52, 90], sh: [48, 82], el: [52, 78], ha: [50, 76], hip: [52, 60], kn: [62, 74], ft: [74, 86] },
    b: { head: [30, 38], sh: [38, 46], el: [42, 50], ha: [40, 46], hip: [52, 60], kn: [62, 74], ft: [74, 86] },
    arrow: { from: [36, 80], to: [24, 50], bend: 8 },
    props: ['M42,52 L60,66 M56,64 L62,94 M70,90 L82,84'],
  },
  ham_curl: {
    a: { head: [10, 50], sh: [20, 54], el: [16, 64], ha: [10, 68], hip: [48, 56], kn: [70, 56], ft: [90, 56], toe: [92, 50] },
    b: { head: [10, 50], sh: [20, 54], el: [16, 64], ha: [10, 68], hip: [48, 56], kn: [70, 56], ft: [62, 34], toe: [56, 32] },
    arrow: { from: [92, 46], to: [70, 26], bend: -10 },
    props: ['M6,61 L80,61 M12,61 L12,94 M74,61 L74,94'],
  },
  seated_ham_curl: {
    a: at(SEAT, { kn: [58, 64], ft: [80, 64], toe: [82, 58] }),
    b: at(SEAT, { kn: [58, 64], ft: [56, 86], toe: [60, 88] }),
    arrow: { from: [88, 66], to: [68, 90], bend: 8 },
    props: [seatProp, 'M52,58 L66,58'],
  },
  standing_ham_curl: {
    a: at(STAND, { el: [56, 36], ha: [64, 40], kn2: [52, 72], ft2: [52, 92] }),
    b: at(STAND, { el: [56, 36], ha: [64, 40], kn2: [52, 72], ft2: [34, 62], toe2: [32, 56] }),
    arrow: { from: [44, 90], to: [26, 66], bend: 8 },
    props: ['M66,40 L76,40 M58,64 L58,80'],
  },
  nordic: {
    a: { ...KNEEL, head: [40, 28], sh: [40, 38], el: [44, 50], ha: [50, 56], hip: [40, 64] },
    b: { ...KNEEL, head: [84, 74], sh: [76, 76], el: [80, 84], ha: [86, 90], hip: [58, 80] },
    arrow: { from: [52, 30], to: [86, 60], bend: -8 },
    props: [floor, 'M16,86 L26,86'],
  },
  glute: {
    a: { head: [14, 46], sh: [22, 54], el: [30, 66], ha: [40, 74], hip: [44, 76], kn: [64, 64], ft: [66, 90] },
    b: { head: [14, 46], sh: [22, 54], el: [32, 56], ha: [42, 58], hip: [44, 58], kn: [64, 58], ft: [66, 90] },
    arrow: { from: [44, 92], to: [44, 70] },
    props: ['M4,58 L22,58 L22,94 M4,58 L4,94'],
  },
  glute_bridge: {
    a: { ...SUPINE, el: [30, 88], ha: [38, 88], hip: [46, 88], kn: [62, 72], ft: [70, 90] },
    b: { ...SUPINE, el: [30, 88], ha: [38, 88], hip: [46, 72], kn: [62, 68], ft: [70, 90] },
    arrow: { from: [46, 64], to: [46, 50] },
    props: [floor],
  },
  glute_kickback: {
    a: { head: [24, 40], sh: [32, 46], el: [30, 58], ha: [28, 68], hip: [56, 52], kn: [56, 72], ft: [58, 92], kn2: [60, 70], ft2: [50, 84] },
    b: { head: [24, 40], sh: [32, 46], el: [30, 58], ha: [28, 68], hip: [56, 52], kn: [56, 72], ft: [58, 92], kn2: [74, 42], ft2: [92, 40] },
    arrow: { from: [70, 86], to: [92, 50], bend: 10 },
    props: ['M20,70 L40,70 M30,70 L30,94'],
  },
  cable_kickback: {
    a: { head: [56, 14], sh: [54, 24], el: [62, 32], ha: [72, 32], hip: [50, 52], kn: [50, 72], ft: [50, 92], kn2: [52, 72], ft2: [56, 90] },
    b: { head: [56, 14], sh: [54, 24], el: [62, 32], ha: [72, 32], hip: [50, 52], kn: [50, 72], ft: [50, 92], kn2: [36, 68], ft2: [22, 78] },
    arrow: { from: [44, 92], to: [20, 84], bend: 6 },
    anchor: [94, 90],
    cableFrom: 'ft2',
  },
  adductor: {
    // elölnézet, ülve: a térdek széttárva → összezárva
    a: { head: [50, 22], sh: [50, 32], el: [40, 46], ha: [36, 58], el2: [60, 46], ha2: [64, 58], hip: [50, 62], kn: [30, 72], ft: [32, 90], kn2: [70, 72], ft2: [68, 90], toe: [28, 92], toe2: [72, 92] },
    b: { head: [50, 22], sh: [50, 32], el: [40, 46], ha: [36, 58], el2: [60, 46], ha2: [64, 58], hip: [50, 62], kn: [46, 72], ft: [44, 90], kn2: [54, 72], ft2: [56, 90], toe: [40, 92], toe2: [60, 92] },
    arrow: { from: [20, 72], to: [38, 72] },
    props: ['M30,64 L70,64'],
  },
  abductor: {
    a: { head: [50, 22], sh: [50, 32], el: [40, 46], ha: [36, 58], el2: [60, 46], ha2: [64, 58], hip: [50, 62], kn: [46, 72], ft: [44, 90], kn2: [54, 72], ft2: [56, 90], toe: [40, 92], toe2: [60, 92] },
    b: { head: [50, 22], sh: [50, 32], el: [40, 46], ha: [36, 58], el2: [60, 46], ha2: [64, 58], hip: [50, 62], kn: [30, 72], ft: [32, 90], kn2: [70, 72], ft2: [68, 90], toe: [28, 92], toe2: [72, 92] },
    arrow: { from: [40, 82], to: [22, 82] },
    props: ['M30,64 L70,64'],
  },
  calf: {
    a: STAND,
    b: at(STAND, { head: [50, 8], sh: [50, 18], el: [51, 32], ha: [52, 46], hip: [50, 46], kn: [50, 66], ft: [50, 86], toe: [55, 92] }),
    arrow: { from: [70, 90], to: [70, 74] },
  },
  calf_bar: {
    a: at(STAND, { el: [42, 27], ha: [47, 22] }),
    b: at(STAND, { head: [50, 8], sh: [50, 18], el: [42, 21], ha: [47, 16], hip: [50, 46], kn: [50, 66], ft: [50, 86], toe: [55, 92] }),
    arrow: { from: [70, 90], to: [70, 74] },
  },
  seated_calf: {
    a: at(SEAT, { el: [46, 52], ha: [54, 60], kn: [56, 64], ft: [56, 88], toe: [62, 90] }),
    b: at(SEAT, { el: [46, 50], ha: [54, 56], kn: [56, 60], ft: [56, 82], toe: [62, 90] }),
    arrow: { from: [72, 88], to: [72, 74] },
    props: [seatProp, 'M48,58 L66,58'],
  },
  // ---------------- mell ----------------
  h_push: { a: at(LYING, { el: [14, 54], ha: [22, 46] }), b: LYING, arrow: { from: [38, 50], to: [38, 30] }, props: [benchFlat] },
  decline_bench: {
    a: { head: [14, 72], sh: [22, 70], el: [16, 62], ha: [24, 56], hip: [52, 62], kn: [66, 52], ft: [74, 62] },
    b: { head: [14, 72], sh: [22, 70], el: [24, 56], ha: [28, 42], hip: [52, 62], kn: [66, 52], ft: [74, 62] },
    arrow: { from: [40, 56], to: [40, 38] },
    props: ['M8,76 L66,60 M58,62 L58,94 M16,74 L16,94'],
  },
  incline_push: {
    a: { head: [24, 34], sh: [28, 43], el: [20, 50], ha: [32, 40], hip: [46, 66], kn: [64, 64], ft: [66, 92] },
    b: { head: [24, 34], sh: [28, 43], el: [34, 32], ha: [44, 22], hip: [46, 66], kn: [64, 64], ft: [66, 92] },
    arrow: { from: [50, 40], to: [56, 22] },
    props: ['M18,38 L44,72 M40,72 L60,72 M44,72 L44,94'],
  },
  chest_fly: { a: at(LYING, { el: [12, 50], ha: [6, 46] }), b: LYING, arrow: { from: [6, 38], to: [22, 24], bend: -8 }, props: [benchFlat] },
  incline_fly: {
    a: { head: [24, 34], sh: [28, 43], el: [16, 44], ha: [8, 40], hip: [46, 66], kn: [64, 64], ft: [66, 92] },
    b: { head: [24, 34], sh: [28, 43], el: [34, 32], ha: [44, 22], hip: [46, 66], kn: [64, 64], ft: [66, 92] },
    arrow: { from: [8, 30], to: [36, 14], bend: -8 },
    props: ['M18,38 L44,72 M40,72 L60,72 M44,72 L44,94'],
  },
  seated_push: {
    a: { head: [30, 34], sh: [32, 44], el: [36, 54], ha: [46, 44], hip: [34, 70], kn: [54, 70], ft: [56, 92] },
    b: { head: [30, 34], sh: [32, 44], el: [52, 46], ha: [68, 44], hip: [34, 70], kn: [54, 70], ft: [56, 92] },
    arrow: { from: [54, 34], to: [74, 34] },
    props: ['M22,74 L60,74 M24,74 L20,30 M40,74 L40,94'],
  },
  seated_push_incline: {
    a: { head: [30, 34], sh: [32, 44], el: [36, 54], ha: [46, 44], hip: [34, 70], kn: [54, 70], ft: [56, 92] },
    b: { head: [30, 34], sh: [32, 44], el: [48, 36], ha: [62, 26], hip: [34, 70], kn: [54, 70], ft: [56, 92] },
    arrow: { from: [52, 44], to: [68, 26] },
    props: ['M22,74 L60,74 M24,74 L20,30 M40,74 L40,94'],
  },
  pec_deck: {
    a: { head: [30, 30], sh: [32, 40], el: [22, 42], ha: [14, 36], hip: [34, 68], kn: [54, 68], ft: [56, 92] },
    b: { head: [30, 30], sh: [32, 40], el: [46, 42], ha: [58, 38], hip: [34, 68], kn: [54, 68], ft: [56, 92] },
    arrow: { from: [14, 26], to: [56, 26], bend: -10 },
    props: ['M22,72 L60,72 M26,72 L24,26 M40,72 L40,94'],
  },
  cable_press: {
    a: { head: [52, 14], sh: [52, 24], el: [42, 34], ha: [56, 30], hip: [48, 52], kn: [62, 70], ft: [66, 92], kn2: [40, 72], ft2: [30, 92] },
    b: { head: [52, 14], sh: [52, 24], el: [66, 27], ha: [80, 30], hip: [48, 52], kn: [62, 70], ft: [66, 92], kn2: [40, 72], ft2: [30, 92] },
    arrow: { from: [60, 40], to: [80, 40] },
    anchor: [6, 30],
  },
  cable_fly_high: {
    a: { head: [52, 14], sh: [52, 24], el: [40, 16], ha: [30, 8], hip: [48, 52], kn: [62, 70], ft: [66, 92], kn2: [40, 72], ft2: [30, 92] },
    b: { head: [52, 14], sh: [52, 24], el: [64, 34], ha: [74, 44], hip: [48, 52], kn: [62, 70], ft: [66, 92], kn2: [40, 72], ft2: [30, 92] },
    arrow: { from: [32, 0], to: [80, 36], bend: 12 },
    anchor: [6, 2],
  },
  cable_fly_low: {
    a: { head: [52, 14], sh: [52, 24], el: [42, 36], ha: [34, 48], hip: [48, 52], kn: [62, 70], ft: [66, 92], kn2: [40, 72], ft2: [30, 92] },
    b: { head: [52, 14], sh: [52, 24], el: [64, 20], ha: [74, 12], hip: [48, 52], kn: [62, 70], ft: [66, 92], kn2: [40, 72], ft2: [30, 92] },
    arrow: { from: [34, 58], to: [82, 16], bend: 14 },
    anchor: [6, 90],
  },
  dip: {
    a: { head: [54, 34], sh: [50, 44], el: [34, 46], ha: [46, 56], hip: [46, 70], kn: [44, 86], ft: [32, 88] },
    b: { head: [52, 18], sh: [50, 28], el: [47, 42], ha: [46, 56], hip: [48, 56], kn: [46, 72], ft: [34, 76] },
    arrow: { from: [78, 64], to: [78, 44] },
    props: ['M30,56 L66,56 M36,56 L36,94 M60,56 L60,94'],
  },
  assisted_dip: {
    a: { head: [54, 34], sh: [50, 44], el: [34, 46], ha: [46, 56], hip: [46, 70], kn: [46, 84], ft: [32, 84] },
    b: { head: [52, 18], sh: [50, 28], el: [47, 42], ha: [46, 56], hip: [48, 56], kn: [48, 70], ft: [34, 70] },
    arrow: { from: [78, 64], to: [78, 44] },
    props: ['M30,56 L66,56 M60,56 L60,94', 'M28,86 L56,86 M42,86 L42,94'],
  },
  dip_machine: {
    a: { head: [34, 28], sh: [36, 38], el: [26, 46], ha: [40, 50], hip: [36, 66], kn: [56, 66], ft: [58, 92] },
    b: { head: [34, 28], sh: [36, 38], el: [38, 52], ha: [42, 66], hip: [36, 66], kn: [56, 66], ft: [58, 92] },
    arrow: { from: [52, 44], to: [52, 64] },
    props: ['M24,70 L60,70 M28,70 L24,24 M40,70 L40,94'],
  },
  bench_dip: {
    a: { head: [42, 48], sh: [40, 58], el: [22, 66], ha: [28, 60], hip: [42, 80], kn: [66, 80], ft: [88, 90] },
    b: { head: [38, 30], sh: [36, 40], el: [32, 50], ha: [28, 60], hip: [40, 64], kn: [64, 72], ft: [88, 90] },
    arrow: { from: [54, 52], to: [54, 32] },
    props: ['M8,60 L34,60 M12,60 L12,94 M30,60 L30,94'],
  },
  pushup: { a: PUSH_LOW, b: PLANK_HI, arrow: { from: [40, 86], to: [40, 64] }, props: [floor] },
  knee_pushup: {
    a: { head: [18, 74], sh: [26, 78], el: [36, 76], ha: [26, 90], hip: [52, 84], kn: [66, 90], ft: [82, 82] },
    b: { head: [18, 52], sh: [26, 58], el: [26, 74], ha: [26, 90], hip: [52, 74], kn: [66, 90], ft: [82, 82] },
    arrow: { from: [42, 86], to: [42, 64] },
    props: [floor],
  },
  incline_pushup: {
    a: { head: [24, 50], sh: [32, 56], el: [40, 54], ha: [28, 66], hip: [58, 74], kn: [74, 84], ft: [90, 90] },
    b: { head: [20, 36], sh: [28, 44], el: [28, 56], ha: [28, 66], hip: [58, 66], kn: [74, 78], ft: [90, 90] },
    arrow: { from: [46, 64], to: [42, 46] },
    props: ['M10,66 L36,66 M14,66 L14,94 M32,66 L32,94', floor],
  },
  decline_pushup: {
    a: { head: [16, 82], sh: [24, 84], el: [34, 82], ha: [24, 92], hip: [54, 72], kn: [70, 63], ft: [86, 56] },
    b: { head: [16, 66], sh: [24, 70], el: [24, 80], ha: [24, 92], hip: [54, 63], kn: [70, 59], ft: [86, 56] },
    arrow: { from: [40, 88], to: [40, 70] },
    props: ['M74,58 L98,58 M78,58 L78,94 M94,58 L94,94', floor],
  },
  // ---------------- váll ----------------
  v_push: { a: at(STAND, { el: [58, 32], ha: [56, 22] }), b: at(STAND, { el: [61, 14], ha: [59, 2] }), arrow: { from: [74, 28], to: [74, 8] } },
  seated_press: {
    a: { head: [34, 32], sh: [34, 42], el: [44, 44], ha: [42, 32], hip: [36, 70], kn: [56, 70], ft: [58, 92] },
    b: { head: [34, 32], sh: [34, 42], el: [42, 24], ha: [40, 8], hip: [36, 70], kn: [56, 70], ft: [58, 92] },
    arrow: { from: [58, 34], to: [58, 12] },
    props: ['M24,74 L62,74 M26,74 L22,26 M44,74 L44,94'],
  },
  landmine: {
    a: { head: [50, 14], sh: [50, 24], el: [56, 36], ha: [58, 26], hip: [48, 52], kn: [60, 72], ft: [64, 92], kn2: [42, 72], ft2: [34, 92] },
    b: { head: [50, 14], sh: [50, 24], el: [62, 18], ha: [74, 10], hip: [48, 52], kn: [60, 72], ft: [64, 92], kn2: [42, 72], ft2: [34, 92] },
    arrow: { from: [70, 34], to: [84, 14] },
    hand: 'landmine',
  },
  handstand_pushup: {
    a: { head: [64, 84], sh: [62, 76], el: [52, 82], ha: [58, 92], hip: [72, 50], kn: [76, 30], ft: [78, 12] },
    b: { head: [62, 70], sh: [62, 62], el: [60, 78], ha: [58, 92], hip: [72, 36], kn: [76, 18], ft: [78, 0] },
    arrow: { from: [40, 84], to: [40, 64] },
    props: ['M84,-4 L84,94', floor],
  },
  pike_pushup: {
    a: { head: [30, 84], sh: [36, 76], el: [44, 82], ha: [30, 92], hip: [56, 48], kn: [68, 70], ft: [80, 90] },
    b: { head: [28, 72], sh: [34, 64], el: [32, 78], ha: [30, 92], hip: [56, 44], kn: [68, 68], ft: [80, 90] },
    arrow: { from: [16, 86], to: [16, 66] },
    props: [floor],
  },
  lateral: {
    a: FRONT,
    b: { ...FRONT, el: [38, 26], ha: [24, 26], el2: [62, 26], ha2: [76, 26] },
    arrow: { from: [34, 50], to: [18, 32], bend: 6 },
  },
  lateral_seated: {
    a: { ...FRONT, kn: [40, 70], ft: [40, 90], kn2: [60, 70], ft2: [60, 90], hip: [50, 60], head: [50, 22], sh: [50, 32], el: [42, 46], ha: [40, 58], el2: [58, 46], ha2: [60, 58] },
    b: { ...FRONT, kn: [40, 70], ft: [40, 90], kn2: [60, 70], ft2: [60, 90], hip: [50, 60], head: [50, 22], sh: [50, 32], el: [38, 34], ha: [24, 34], el2: [62, 34], ha2: [76, 34] },
    arrow: { from: [34, 56], to: [18, 40], bend: 6 },
    props: ['M32,64 L68,64'],
  },
  upright_row: {
    a: at(STAND, { el: [52, 38], ha: [54, 54] }),
    b: at(STAND, { el: [40, 22], ha: [56, 26] }),
    arrow: { from: [70, 54], to: [70, 28] },
  },
  front_raise: { a: STAND, b: at(STAND, { el: [63, 25], ha: [76, 22] }), arrow: { from: [64, 54], to: [84, 30], bend: -8 } },
  rear_delt: {
    a: at(STAND, { el: [64, 26], ha: [78, 24] }),
    b: at(STAND, { el: [40, 22], ha: [58, 18] }),
    arrow: { from: [80, 34], to: [62, 34] },
  },
  bent_lateral: {
    // elölnézet, előredőlve
    a: { head: [50, 36], sh: [50, 44], el: [46, 56], ha: [46, 68], el2: [54, 56], ha2: [54, 68], hip: [50, 50], kn: [44, 70], ft: [42, 92], kn2: [56, 70], ft2: [58, 92], toe: [38, 92], toe2: [62, 92] },
    b: { head: [50, 36], sh: [50, 44], el: [36, 46], ha: [22, 46], el2: [64, 46], ha2: [78, 46], hip: [50, 50], kn: [44, 70], ft: [42, 92], kn2: [56, 70], ft2: [58, 92], toe: [38, 92], toe2: [62, 92] },
    arrow: { from: [40, 70], to: [20, 54], bend: 6 },
  },
  reverse_pec: {
    a: { head: [40, 30], sh: [40, 40], el: [54, 38], ha: [68, 36], hip: [38, 68], kn: [58, 68], ft: [60, 92] },
    b: { head: [40, 30], sh: [40, 40], el: [28, 38], ha: [16, 36], hip: [38, 68], kn: [58, 68], ft: [60, 92] },
    arrow: { from: [68, 26], to: [16, 26], bend: -10 },
    props: ['M28,72 L64,72 M44,72 L44,94 M50,32 L50,60'],
  },
  pull_apart: {
    a: { ...FRONT, el: [42, 30], ha: [48, 30], el2: [58, 30], ha2: [52, 30] },
    b: { ...FRONT, el: [36, 26], ha: [22, 26], el2: [64, 26], ha2: [78, 26] },
    arrow: { from: [40, 16], to: [20, 16] },
    hand: 'band',
  },
  external_rot: {
    a: { ...FRONT, el: [40, 40], ha: [50, 44] },
    b: { ...FRONT, el: [40, 40], ha: [28, 40] },
    arrow: { from: [50, 52], to: [26, 50], bend: 6 },
    anchor: [96, 44],
  },
  ytw: {
    a: FRONT,
    b: { ...FRONT, el: [40, 12], ha: [32, 2], el2: [60, 12], ha2: [68, 2] },
    arrow: { from: [28, 40], to: [24, 10], bend: -6 },
  },
  overhead_carry: {
    a: at(STAND, { el: [52, 10], ha: [53, -4] }),
    b: at(STAND, { el: [52, 10], ha: [53, -4] }),
    arrow: { from: [36, 70], to: [16, 70] },
  },
  // ---------------- hát ----------------
  v_pull: {
    a: { head: [44, 40], sh: [44, 50], el: [46, 30], ha: [48, 12], hip: [44, 74], kn: [64, 74], ft: [64, 92] },
    b: { head: [44, 40], sh: [44, 50], el: [36, 60], ha: [50, 44], hip: [44, 74], kn: [64, 74], ft: [64, 92] },
    arrow: { from: [66, 14], to: [66, 38] },
    props: ['M32,76 L62,76 M36,76 L36,94', 'M54,68 L70,68'],
    anchor: [48, 0],
  },
  pullup: { a: HANG, b: { head: [52, 8], sh: [50, 22], el: [40, 26], ha: [50, 16], hip: [50, 48], kn: [52, 64], ft: [48, 78] }, arrow: { from: [74, 62], to: [74, 42] }, props: [barTop] },
  pullup_neg: { a: { head: [52, 8], sh: [50, 22], el: [40, 26], ha: [50, 16], hip: [50, 48], kn: [52, 64], ft: [48, 78] }, b: HANG, arrow: { from: [74, 42], to: [74, 62] }, props: [barTop] },
  assisted_pullup: {
    a: { head: [50, 30], sh: [50, 38], el: [50, 27], ha: [50, 16], hip: [50, 64], kn: [50, 80], ft: [36, 80] },
    b: { head: [52, 8], sh: [50, 22], el: [40, 26], ha: [50, 16], hip: [50, 48], kn: [50, 64], ft: [36, 64] },
    arrow: { from: [74, 62], to: [74, 42] },
    props: [barTop, 'M28,82 L60,82 M44,82 L44,94'],
  },
  inverted_row: {
    a: { head: [22, 72], sh: [32, 72], el: [32, 60], ha: [32, 48], hip: [60, 80], kn: [76, 86], ft: [92, 90] },
    b: { head: [22, 54], sh: [32, 56], el: [46, 54], ha: [32, 48], hip: [60, 72], kn: [76, 82], ft: [92, 90] },
    arrow: { from: [12, 82], to: [12, 58] },
    props: ['M22,48 L44,48 M40,48 L40,94', floor],
  },
  h_pull: {
    a: { head: [30, 40], sh: [32, 50], el: [54, 56], ha: [74, 60], hip: [30, 76], kn: [52, 70], ft: [72, 80] },
    b: { head: [30, 40], sh: [32, 50], el: [24, 60], ha: [46, 64], hip: [30, 76], kn: [52, 70], ft: [72, 80] },
    arrow: { from: [74, 50], to: [52, 50] },
    props: ['M18,79 L44,79 M74,72 L74,90'],
    anchor: [96, 62],
  },
  rower: {
    a: { head: [52, 44], sh: [50, 54], el: [62, 62], ha: [76, 64], hip: [40, 78], kn: [56, 62], ft: [72, 80] },
    b: { head: [26, 40], sh: [30, 50], el: [24, 62], ha: [42, 64], hip: [34, 78], kn: [56, 74], ft: [76, 80] },
    arrow: { from: [70, 50], to: [44, 50] },
    props: ['M8,82 L94,82 M86,82 L92,64'],
    anchor: [92, 66],
  },
  machine_row: {
    a: { head: [32, 36], sh: [34, 46], el: [48, 46], ha: [64, 44], hip: [30, 72], kn: [50, 72], ft: [52, 92] },
    b: { head: [32, 36], sh: [34, 46], el: [20, 50], ha: [36, 50], hip: [30, 72], kn: [50, 72], ft: [52, 92] },
    arrow: { from: [62, 34], to: [40, 34] },
    props: ['M20,76 L48,76 M34,76 L34,94 M46,36 L46,62'],
  },
  bent_row: { a: BENT, b: at(BENT, { el: [48, 40], ha: [56, 52] }), arrow: { from: [80, 64], to: [80, 46] } },
  db_row_bench: {
    a: { head: [10, 42], sh: [20, 46], el: [26, 60], ha: [28, 76], el2: [20, 56], ha2: [20, 66], hip: [46, 48], kn: [56, 70], ft: [58, 92], kn2: [36, 66], ft2: [44, 66] },
    b: { head: [10, 42], sh: [20, 46], el: [34, 40], ha: [30, 54], el2: [20, 56], ha2: [20, 66], hip: [46, 48], kn: [56, 70], ft: [58, 92], kn2: [36, 66], ft2: [44, 66] },
    arrow: { from: [4, 82], to: [4, 58] },
    props: ['M8,68 L50,68 M12,68 L12,94 M46,68 L46,94'],
  },
  incline_row: {
    a: { head: [64, 38], sh: [56, 44], el: [56, 58], ha: [56, 72], hip: [34, 62], kn: [26, 78], ft: [18, 92] },
    b: { head: [64, 38], sh: [56, 44], el: [44, 50], ha: [50, 62], hip: [34, 62], kn: [26, 78], ft: [18, 92] },
    arrow: { from: [74, 74], to: [74, 54] },
    props: ['M30,70 L62,50 M46,62 L46,94'],
  },
  lat_iso: {
    a: at(STAND, { head: [54, 15], sh: [52, 25], el: [62, 18], ha: [72, 12] }),
    b: at(STAND, { head: [54, 15], sh: [52, 25], el: [58, 40], ha: [58, 54] }),
    arrow: { from: [80, 18], to: [70, 52], bend: 8 },
    anchor: [84, 0],
  },
  pullover: {
    a: at(LYING, { el: [10, 50], ha: [2, 54] }),
    b: LYING,
    arrow: { from: [2, 44], to: [18, 24], bend: -8 },
    props: [benchFlat],
  },
  shrug: { a: STAND, b: at(STAND, { head: [50, 10], sh: [50, 19] }), arrow: { from: [68, 30], to: [68, 18] } },
  superman: {
    a: { head: [12, 84], sh: [22, 87], el: [12, 88], ha: [2, 88], hip: [50, 88], kn: [70, 88], ft: [88, 88] },
    b: { head: [12, 78], sh: [22, 82], el: [12, 76], ha: [2, 70], hip: [50, 88], kn: [70, 84], ft: [88, 76] },
    arrow: { from: [94, 88], to: [94, 70] },
    props: [floor],
  },
  scap: { a: HANG, b: at(HANG, { head: [50, 26], sh: [50, 34], hip: [50, 60], kn: [52, 76], ft: [48, 90] }), arrow: { from: [70, 40], to: [70, 30] }, props: [barTop] },
  // ---------------- kar ----------------
  biceps: { a: at(STAND, { el: [55, 40], ha: [57, 56] }), b: at(STAND, { el: [55, 40], ha: [63, 27] }), arrow: { from: [66, 56], to: [68, 32], bend: -8 } },
  incline_curl: {
    a: { head: [20, 30], sh: [24, 40], el: [22, 54], ha: [20, 68], hip: [38, 70], kn: [56, 70], ft: [60, 92] },
    b: { head: [20, 30], sh: [24, 40], el: [22, 54], ha: [32, 44], hip: [38, 70], kn: [56, 70], ft: [60, 92] },
    arrow: { from: [12, 70], to: [34, 34], bend: 10 },
    props: ['M14,30 L36,72 M30,74 L60,74 M44,74 L44,94'],
  },
  concentration: {
    a: { head: [56, 32], sh: [48, 40], el: [56, 58], ha: [58, 76], hip: [32, 66], kn: [56, 66], ft: [58, 92] },
    b: { head: [56, 32], sh: [48, 40], el: [56, 58], ha: [54, 42], hip: [32, 66], kn: [56, 66], ft: [58, 92] },
    arrow: { from: [70, 76], to: [66, 46], bend: -6 },
    props: [seatProp],
  },
  preacher: {
    a: { head: [36, 28], sh: [36, 38], el: [56, 58], ha: [68, 70], hip: [34, 68], kn: [54, 68], ft: [56, 92] },
    b: { head: [36, 28], sh: [36, 38], el: [56, 58], ha: [52, 42], hip: [34, 68], kn: [54, 68], ft: [56, 92] },
    arrow: { from: [76, 66], to: [60, 36], bend: -8 },
    props: ['M42,40 L62,62 M24,72 L58,72 M40,72 L40,94'],
  },
  bayesian: {
    a: { head: [54, 14], sh: [54, 24], el: [46, 38], ha: [38, 50], hip: [50, 52], kn: [62, 70], ft: [66, 92], kn2: [42, 72], ft2: [34, 92] },
    b: { head: [54, 14], sh: [54, 24], el: [46, 38], ha: [56, 30], hip: [50, 52], kn: [62, 70], ft: [66, 92], kn2: [42, 72], ft2: [34, 92] },
    arrow: { from: [36, 58], to: [60, 38], bend: 8 },
    anchor: [4, 86],
  },
  triceps: {
    a: at(STAND, { el: [57, 40], ha: [68, 30] }),
    b: at(STAND, { el: [57, 40], ha: [62, 56] }),
    arrow: { from: [76, 32], to: [72, 54], bend: -6 },
    anchor: [72, 0],
  },
  kickback: {
    a: { ...BENT, el: [46, 40], ha: [46, 54] },
    b: { ...BENT, el: [46, 40], ha: [32, 40] },
    arrow: { from: [44, 62], to: [26, 46], bend: 6 },
  },
  skullcrusher: {
    a: at(LYING, { el: [24, 40], ha: [12, 46] }),
    b: at(LYING, { el: [24, 44], ha: [26, 30] }),
    arrow: { from: [6, 40], to: [22, 22], bend: -6 },
    props: [benchFlat],
  },
  overhead_triceps: {
    a: { head: [34, 30], sh: [34, 40], el: [38, 20], ha: [28, 28], hip: [36, 66], kn: [56, 66], ft: [56, 90] },
    b: { head: [34, 30], sh: [34, 40], el: [38, 20], ha: [40, 4], hip: [36, 66], kn: [56, 66], ft: [56, 90] },
    arrow: { from: [24, 22], to: [40, -2], bend: -6 },
    props: ['M24,70 L60,70 M30,70 L30,94 M56,70 L56,94 M26,70 L22,36'],
  },
  overhead_triceps_cable: {
    a: { head: [56, 18], sh: [54, 28], el: [64, 16], ha: [52, 12], hip: [46, 52], kn: [60, 70], ft: [66, 92], kn2: [38, 72], ft2: [30, 92] },
    b: { head: [56, 18], sh: [54, 28], el: [64, 16], ha: [78, 10], hip: [46, 52], kn: [60, 70], ft: [66, 92], kn2: [38, 72], ft2: [30, 92] },
    arrow: { from: [60, 2], to: [84, 2] },
    anchor: [4, 22],
  },
  triceps_machine: {
    a: { head: [36, 28], sh: [36, 38], el: [56, 58], ha: [52, 42], hip: [34, 68], kn: [54, 68], ft: [56, 92] },
    b: { head: [36, 28], sh: [36, 38], el: [56, 58], ha: [68, 70], hip: [34, 68], kn: [54, 68], ft: [56, 92] },
    arrow: { from: [62, 36], to: [76, 64], bend: 8 },
    props: ['M42,40 L62,62 M24,72 L58,72 M40,72 L40,94'],
  },
  forearm: {
    a: at(SEAT, { el: [52, 62], ha: [70, 64] }),
    b: at(SEAT, { el: [52, 62], ha: [70, 56] }),
    arrow: { from: [78, 66], to: [78, 54] },
    props: [seatProp],
  },
  forearm_rot: {
    a: at(SEAT, { el: [52, 62], ha: [70, 60] }),
    b: at(SEAT, { el: [52, 62], ha: [70, 60] }),
    arrow: { from: [64, 50], to: [78, 50], bend: -8, both: true },
    props: [seatProp],
  },
  wrist_behind: {
    a: at(STAND, { el: [46, 38], ha: [42, 54] }),
    b: at(STAND, { el: [46, 38], ha: [40, 48] }),
    arrow: { from: [30, 58], to: [30, 46] },
  },
  wrist_roller: {
    ...same(at(STAND, { el: [64, 26], ha: [78, 28] })),
    arrow: { from: [70, 40], to: [86, 40], bend: 10, both: true },
    props: ['M78,30 L78,62 M74,62 L82,62 L82,70 L74,70 Z'],
  },
  gripper: {
    ...same(at(STAND, { el: [60, 36], ha: [70, 28] })),
    arrow: { from: [80, 20], to: [74, 26] },
  },
  grip: { ...same(HANG), props: [barTop], hold: true },
  pinch: { ...same(at(STAND, { el: [52, 38], ha: [54, 54] })), hold: true, hand: 'plate' },
  carry: { a: STAND, b: at(STAND, { el: [51, 38], ha: [52, 54] }), arrow: { from: [30, 60], to: [14, 60] } },
  // ---------------- has / törzs ----------------
  core: {
    a: { head: [16, 82], sh: [26, 84], el: [22, 76], ha: [16, 74], hip: [52, 86], kn: [66, 70], ft: [80, 90] },
    b: { head: [32, 62], sh: [36, 72], el: [30, 64], ha: [26, 60], hip: [52, 86], kn: [66, 70], ft: [80, 90] },
    arrow: { from: [18, 70], to: [30, 52], bend: -6 },
    props: [floor],
  },
  situp: {
    a: { ...SUPINE, el: [28, 80], ha: [22, 78], kn: [64, 70], ft: [78, 90] },
    b: { head: [46, 50], sh: [44, 60], el: [52, 70], ha: [46, 68], hip: [50, 87], kn: [64, 70], ft: [78, 90] },
    arrow: { from: [16, 72], to: [40, 46], bend: -8 },
    props: [floor],
  },
  bicycle_crunch: {
    a: { head: [22, 74], sh: [30, 80], el: [30, 68], ha: [22, 70], hip: [52, 86], kn: [72, 80], ft: [90, 80], kn2: [48, 68], ft2: [62, 66] },
    b: { head: [22, 74], sh: [30, 80], el: [30, 68], ha: [22, 70], hip: [52, 86], kn: [48, 68], ft: [62, 66], kn2: [72, 80], ft2: [90, 80] },
    arrow: { from: [40, 56], to: [62, 56], both: true },
    props: [floor],
  },
  leg_raise_lying: {
    a: { ...SUPINE, el: [30, 88], ha: [38, 88], kn: [70, 88], ft: [90, 88] },
    b: { ...SUPINE, el: [30, 88], ha: [38, 88], kn: [52, 68], ft: [54, 48] },
    arrow: { from: [86, 78], to: [64, 48], bend: -10 },
    props: [floor],
  },
  dead_bug: {
    a: { ...SUPINE, el: [22, 72], ha: [22, 58], el2: [24, 72], ha2: [24, 58], kn: [50, 66], ft: [66, 66], kn2: [52, 66], ft2: [68, 66] },
    b: { ...SUPINE, el: [10, 76], ha: [0, 72], el2: [24, 72], ha2: [24, 58], kn: [68, 82], ft: [88, 82], kn2: [52, 66], ft2: [68, 66] },
    arrow: { from: [72, 62], to: [90, 76], bend: -6 },
    props: [floor],
  },
  hollow: {
    ...same({ head: [22, 74], sh: [30, 78], el: [18, 72], ha: [6, 68], hip: [50, 86], kn: [68, 80], ft: [88, 74] }),
    hold: true,
    props: [floor],
  },
  wiper: {
    a: { ...SUPINE, el: [22, 90], ha: [22, 92], kn: [52, 68], ft: [54, 48] },
    b: { ...SUPINE, el: [22, 90], ha: [22, 92], kn: [64, 70], ft: [78, 56] },
    arrow: { from: [44, 40], to: [82, 46], bend: -8, both: true },
    props: [floor],
  },
  bird_dog: {
    a: { head: [22, 60], sh: [30, 66], el: [30, 78], ha: [30, 90], el2: [32, 78], ha2: [32, 90], hip: [62, 66], kn: [62, 90], ft: [80, 90], kn2: [64, 90], ft2: [82, 90] },
    b: { head: [22, 60], sh: [30, 66], el: [16, 64], ha: [2, 62], el2: [32, 78], ha2: [32, 90], hip: [62, 66], kn: [78, 64], ft: [96, 62], kn2: [64, 90], ft2: [82, 90] },
    props: [floor],
  },
  mountain: {
    a: { ...PLANK_HI, kn2: [72, 78], ft2: [90, 86] },
    b: { ...PLANK_HI, kn2: [40, 70], ft2: [52, 84] },
    arrow: { from: [86, 72], to: [52, 66], both: true },
    props: [floor],
  },
  plank: {
    ...same({ head: [18, 60], sh: [26, 66], el: [26, 80], ha: [34, 82], hip: [58, 70], kn: [74, 76], ft: [90, 82], toe: [92, 86] }),
    hold: true,
    props: ['M4,86 L96,86'],
  },
  side_plank: {
    ...same({ head: [16, 64], sh: [22, 72], el: [22, 86], ha: [32, 88], hip: [52, 78], kn: [70, 84], ft: [88, 88], el2: [30, 68], ha2: [38, 66] }),
    hold: true,
    props: ['M4,90 L96,90'],
  },
  copenhagen: {
    ...same({ head: [16, 64], sh: [22, 72], el: [22, 86], ha: [32, 88], hip: [52, 72], kn: [68, 66], ft: [84, 60], kn2: [62, 80], ft2: [66, 90] }),
    hold: true,
    props: ['M4,90 L60,90', 'M76,62 L98,62 M92,62 L92,94'],
  },
  l_sit: {
    ...same({ head: [40, 44], sh: [40, 54], el: [42, 66], ha: [42, 80], hip: [40, 80], kn: [60, 80], ft: [80, 80], toe: [84, 76] }),
    hold: true,
    props: ['M34,82 L50,82 M36,82 L36,94 M48,82 L48,94'],
  },
  hanging_leg_raise: {
    a: HANG,
    b: { ...HANG, kn: [68, 64], ft: [86, 64], toe: [88, 60] },
    arrow: { from: [64, 90], to: [90, 72], bend: 8 },
    props: [barTop],
  },
  hanging_knee_raise: {
    a: HANG,
    b: { ...HANG, kn: [66, 56], ft: [66, 74] },
    arrow: { from: [64, 90], to: [80, 62], bend: 6 },
    props: [barTop],
  },
  captain: {
    a: { head: [44, 24], sh: [44, 34], el: [56, 38], ha: [68, 38], hip: [44, 62], kn: [46, 80], ft: [46, 94] },
    b: { head: [44, 24], sh: [44, 34], el: [56, 38], ha: [68, 38], hip: [44, 62], kn: [62, 56], ft: [62, 74] },
    arrow: { from: [60, 90], to: [76, 64], bend: 6 },
    props: ['M38,24 L38,70', 'M50,42 L74,42', 'M38,70 L38,94'],
  },
  russian_twist: {
    a: { head: [30, 54], sh: [34, 64], el: [44, 70], ha: [54, 66], hip: [44, 86], kn: [62, 70], ft: [78, 80] },
    b: { head: [30, 54], sh: [34, 64], el: [44, 70], ha: [54, 66], hip: [44, 86], kn: [62, 70], ft: [78, 80] },
    arrow: { from: [42, 50], to: [66, 50], bend: -8, both: true },
    props: [floor],
  },
  cable_crunch: {
    a: { ...KNEEL, head: [46, 30], sh: [44, 40], el: [52, 36], ha: [48, 30], hip: [40, 66] },
    b: { ...KNEEL, head: [70, 68], sh: [64, 60], el: [68, 70], ha: [66, 62], hip: [40, 66] },
    arrow: { from: [58, 30], to: [80, 60], bend: -8 },
    anchor: [50, 0],
    props: [floor],
  },
  crunch_machine: {
    a: at(SEAT, { el: [44, 40], ha: [40, 34] }),
    b: at(SEAT, { head: [54, 42], sh: [46, 48], el: [54, 50], ha: [50, 44] }),
    arrow: { from: [44, 24], to: [62, 40], bend: -6 },
    props: ['M24,70 L60,70 M30,70 L30,94 M26,70 L22,34'],
  },
  core_rot: {
    a: at(STAND, { el: [62, 34], ha: [72, 38] }),
    b: at(STAND, { el: [40, 34], ha: [30, 38] }),
    arrow: { from: [72, 28], to: [30, 28], bend: -10 },
  },
  rotary_machine: {
    ...same(at(SEAT, { el: [44, 46], ha: [52, 44] })),
    arrow: { from: [20, 14], to: [48, 14], bend: -6, both: true },
    props: [seatProp, 'M26,70 L22,34'],
  },
  woodchop: {
    a: { head: [52, 14], sh: [52, 24], el: [44, 14], ha: [36, 4], hip: [50, 52], kn: [42, 72], ft: [38, 92], kn2: [60, 72], ft2: [64, 92] },
    b: { head: [52, 14], sh: [52, 24], el: [62, 40], ha: [72, 54], hip: [50, 52], kn: [42, 72], ft: [38, 92], kn2: [60, 72], ft2: [64, 92] },
    arrow: { from: [30, 14], to: [76, 64], bend: 10 },
    anchor: [10, -2],
  },
  pallof: {
    a: at(STAND, { el: [58, 34], ha: [58, 28], kn: [44, 72], ft: [40, 92], kn2: [56, 72], ft2: [60, 92] }),
    b: at(STAND, { el: [66, 28], ha: [80, 28], kn: [44, 72], ft: [40, 92], kn2: [56, 72], ft2: [60, 92] }),
    arrow: { from: [60, 40], to: [82, 40] },
    anchor: [6, 28],
  },
  // ---------------- egész test, kondi ----------------
  full_body: {
    a: { head: [47, 32], sh: [46, 41], el: [56, 44], ha: [54, 36], hip: [32, 62], kn: [56, 66], ft: [50, 92] },
    b: at(STAND, { el: [61, 14], ha: [59, 2] }),
    arrow: { from: [76, 60], to: [76, 14] },
  },
  clean: {
    a: DL_START,
    b: at(STAND, { el: [62, 30], ha: [56, 24] }),
    arrow: { from: [80, 74], to: [80, 30] },
  },
  clean_press: {
    a: DL_START,
    b: at(STAND, { el: [61, 14], ha: [59, 2] }),
    arrow: { from: [80, 74], to: [80, 10] },
  },
  getup: {
    a: { ...SUPINE, el: [26, 72], ha: [28, 58], kn: [62, 72], ft: [72, 90] },
    b: at(STAND, { el: [52, 10], ha: [53, -4] }),
    arrow: { from: [80, 84], to: [80, 30] },
    props: [floor],
  },
  slam: {
    a: at(STAND, { el: [56, 10], ha: [54, -2] }),
    b: { head: [70, 40], sh: [62, 44], el: [66, 58], ha: [68, 74], hip: [40, 58], kn: [56, 70], ft: [50, 92] },
    arrow: { from: [80, 20], to: [80, 74] },
    hand: 'ball',
  },
  burpee: {
    a: PUSH_LOW,
    b: { head: [50, 4], sh: [50, 14], el: [56, 6], ha: [58, -2], hip: [50, 42], kn: [50, 62], ft: [50, 80] },
    arrow: { from: [78, 84], to: [78, 50] },
    props: [floor],
  },
  jump: {
    a: { head: [49, 22], sh: [48, 32], el: [44, 44], ha: [40, 54], hip: [40, 60], kn: [58, 72], ft: [50, 92] },
    b: at(STAND, { head: [50, 4], sh: [50, 14], el: [56, 6], ha: [58, 0], hip: [50, 42], kn: [50, 62], ft: [50, 80] }),
    arrow: { from: [74, 80], to: [74, 54] },
  },
  box_jump: {
    a: { head: [22, 30], sh: [22, 40], el: [16, 50], ha: [12, 58], hip: [12, 64], kn: [32, 72], ft: [24, 92] },
    b: { head: [74, 38], sh: [72, 48], el: [80, 50], ha: [86, 46], hip: [62, 62], kn: [80, 64], ft: [72, 72] },
    arrow: { from: [30, 30], to: [62, 26], bend: -10 },
    props: [boxProp],
  },
  sled_push: {
    a: { head: [62, 30], sh: [56, 36], el: [68, 40], ha: [78, 44], hip: [36, 56], kn: [46, 72], ft: [34, 90], kn2: [30, 74], ft2: [18, 90] },
    b: { head: [62, 30], sh: [56, 36], el: [68, 40], ha: [78, 44], hip: [36, 56], kn: [54, 66], ft: [52, 90], kn2: [28, 74], ft2: [14, 88] },
    arrow: { from: [82, 24], to: [98, 24] },
    props: ['M80,40 L80,88 L98,88 M80,60 L98,60'],
  },
  battle_rope: {
    a: { head: [52, 28], sh: [48, 38], el: [60, 44], ha: [70, 38], hip: [38, 60], kn: [56, 68], ft: [52, 92] },
    b: { head: [52, 28], sh: [48, 38], el: [60, 52], ha: [72, 60], hip: [38, 60], kn: [56, 68], ft: [52, 92] },
    arrow: { from: [84, 34], to: [84, 62], both: true },
    props: ['M72,50 Q78,40 84,50 T96,50'],
  },
  jumping_jack: {
    a: FRONT,
    b: { ...FRONT, el: [36, 14], ha: [28, 2], el2: [64, 14], ha2: [72, 2], kn: [40, 70], ft: [32, 90], kn2: [60, 70], ft2: [68, 90], toe: [28, 92], toe2: [72, 92] },
    arrow: { from: [20, 60], to: [20, 30], both: true },
  },
  jump_rope: {
    a: STAND,
    b: at(STAND, { head: [50, 8], sh: [50, 18], el: [56, 30], ha: [62, 40], hip: [50, 46], kn: [50, 66], ft: [50, 84], toe: [55, 88] }),
    arrow: { from: [80, 90], to: [80, 76] },
    props: ['M62,40 Q100,70 50,96 Q10,96 40,40'],
  },
  run: {
    ...same({ head: [52, 14], sh: [50, 24], el: [40, 34], ha: [46, 44], el2: [60, 34], ha2: [66, 26], hip: [48, 52], kn: [62, 64], ft: [56, 82], kn2: [40, 70], ft2: [26, 76] }),
    arrow: { from: [70, 92], to: [92, 92] },
  },
  treadmill: {
    ...same({ head: [52, 12], sh: [50, 22], el: [40, 32], ha: [46, 42], el2: [60, 32], ha2: [66, 24], hip: [48, 50], kn: [62, 62], ft: [56, 80], kn2: [40, 68], ft2: [26, 76] }),
    arrow: { from: [80, 76], to: [96, 76] },
    props: ['M12,84 L86,84 M80,84 L90,40 L96,40'],
  },
  walk: {
    ...same({ head: [52, 14], sh: [50, 24], el: [46, 37], ha: [46, 50], el2: [56, 37], ha2: [60, 48], hip: [50, 52], kn: [58, 72], ft: [62, 92], kn2: [44, 72], ft2: [38, 90] }),
    arrow: { from: [72, 30], to: [92, 30] },
  },
  hike: {
    ...same({ head: [52, 14], sh: [50, 24], el: [56, 36], ha: [64, 42], el2: [46, 37], ha2: [44, 50], hip: [48, 52], kn: [60, 66], ft: [62, 82], kn2: [42, 72], ft2: [36, 90] }),
    arrow: { from: [70, 72], to: [92, 54] },
    props: ['M2,94 L98,70', 'M64,42 L70,92'],
  },
  stair: {
    ...same({ head: [56, 8], sh: [54, 18], el: [62, 28], ha: [70, 32], hip: [50, 46], kn: [62, 56], ft: [62, 72], kn2: [46, 66], ft2: [46, 86] }),
    arrow: { from: [66, 92], to: [90, 70] },
    props: ['M30,94 L30,88 L56,88 L56,74 L76,74 L76,60 L96,60'],
  },
  skierg: {
    a: at(STAND, { el: [58, 12], ha: [62, 0] }),
    b: { head: [64, 22], sh: [58, 30], el: [60, 44], ha: [60, 56], hip: [44, 54], kn: [52, 72], ft: [48, 92] },
    arrow: { from: [76, 6], to: [76, 50] },
    anchor: [64, -6],
  },
  bike: {
    ...same({ head: [52, 26], sh: [46, 34], el: [60, 42], ha: [70, 46], hip: [30, 50], kn: [50, 56], ft: [46, 78], kn2: [42, 66], ft2: [36, 82] }),
    arrow: { from: [32, 90], to: [56, 90], bend: 8 },
    props: ['M24,52 L34,52 M30,52 L42,80 L70,48 M42,80 m-12,0 a12,12 0 1,0 24,0 a12,12 0 1,0 -24,0'],
  },
  air_bike: {
    a: { head: [52, 26], sh: [46, 34], el: [56, 44], ha: [64, 40], hip: [30, 50], kn: [50, 56], ft: [46, 78], kn2: [42, 66], ft2: [36, 82] },
    b: { head: [52, 26], sh: [46, 34], el: [58, 34], ha: [70, 30], hip: [30, 50], kn: [42, 66], ft: [36, 82], kn2: [50, 56], ft2: [46, 78] },
    arrow: { from: [60, 22], to: [76, 22], both: true },
    props: ['M24,52 L34,52 M30,52 L42,80 L66,40 M42,80 m-12,0 a12,12 0 1,0 24,0 a12,12 0 1,0 -24,0'],
  },
  swim: {
    ...same({ head: [80, 50], sh: [72, 52], el: [84, 44], ha: [94, 48], el2: [64, 60], ha2: [56, 62], hip: [44, 54], kn: [28, 52], ft: [12, 56], kn2: [28, 56], ft2: [14, 50] }),
    arrow: { from: [40, 74], to: [70, 74] },
    props: ['M4,46 Q12,42 20,46 T36,46 M60,46 Q68,42 76,46 T96,46'],
  },
  stretch: {
    ...same({ head: [70, 62], sh: [62, 68], el: [72, 76], ha: [82, 84], hip: [40, 86], kn: [62, 86], ft: [82, 86], toe: [84, 80] }),
    hold: true,
    props: [floor],
  },
  foam_roll: {
    ...same({ head: [24, 56], sh: [28, 66], el: [22, 78], ha: [18, 90], hip: [48, 80], kn: [66, 84], ft: [88, 88] }),
    arrow: { from: [44, 66], to: [70, 66], both: true },
    props: ['M60,86 m-5,0 a5,5 0 1,0 10,0 a5,5 0 1,0 -10,0', floor],
  },
}

/**
 * Minden ismert gyakorlat saját rajza: „rajz” vagy „rajz|eszköz”, ahol az eszköz felülírja,
 * mit rajzolunk a kézbe (pl. Smith-gépnél rudat, nem súlytornyot).
 */
export const BY_NAME: Record<string, string> = {
  // egész test / kondi
  'Burpee': 'burpee', 'Erőfelvétel (power clean)': 'clean', 'Farmer séta': 'carry', 'Felhúzás + lökés (clean & press)': 'clean_press',
  'Kettlebell török felállás': 'getup', 'Medicinlabda csapás (ball slam)': 'slam', 'Nyújtás / mobilitás': 'stretch', 'SMR hengerezés': 'foam_roll',
  'Szánhúzás / tolás': 'sled_push|none', 'Thruster': 'full_body', 'Kettlebell lendítés': 'kb_swing',
  // has
  'Ab wheel (hasgörgő)': 'ab_wheel', 'Ablaktörlő (függésben vagy fekve)': 'wiper', 'Bird dog': 'bird_dog', 'Bőröndhordás (egykezes)': 'carry',
  'Dead bug': 'dead_bug', 'Favágó csigán': 'woodchop', 'Fekvő lábemelés': 'leg_raise_lying', 'Felülés': 'situp', 'Hasprés': 'core',
  'Hasprés gépen': 'crunch_machine', 'Hegymászó (mountain climber)': 'mountain', 'Hollow hold': 'hollow', 'Kerékpáros hasprés': 'bicycle_crunch',
  'Kábeles hasprés (térdelő)': 'cable_crunch', 'L-ülés': 'l_sit', 'Lábemelés függésben': 'hanging_leg_raise',
  "Lábemelés támaszban (captain's chair)": 'captain|none', 'Oldalsó plank': 'side_plank', 'Orosz csavarás': 'russian_twist', 'Pallof nyomás': 'pallof',
  'Plank': 'plank', 'Térdemelés függésben': 'hanging_knee_raise', 'Törzsforgató gép': 'rotary_machine',
  // hát
  'Aktív függés (lapocka behúzva)': 'scap', 'Ausztrál húzódzkodás': 'inverted_row', 'Döntött törzsű evezés rúddal': 'bent_row',
  'Egykaros evezés csigán': 'h_pull', 'Egykaros lehúzás csigán': 'v_pull', 'Egykezes evezés kézisúlyzóval': 'db_row_bench',
  'Evezés Smith-gépen': 'bent_row|rúd', 'Evezés gépen': 'machine_row', 'Felhúzás': 'deadlift', 'Gumiszalagos húzódzkodás': 'pullup',
  'Húzódzkodás': 'pullup', 'Húzódzkodás segítő gépen': 'assisted_pullup', 'Lapockahúzás függésben': 'scap', 'Lehúzás csigán': 'v_pull',
  'Lehúzás fordított fogással': 'v_pull', 'Lehúzás szűk fogással': 'v_pull', 'Lehúzó gép (lat pulldown machine)': 'v_pull',
  'Mellkastámaszos evezés gépen': 'machine_row', 'Mellkastámaszos evezés kézisúlyzóval': 'incline_row', 'Negatív húzódzkodás': 'pullup_neg',
  'Nyújtott karú lehúzás csigán': 'lat_iso', 'Pendlay evezés': 'bent_row', 'Pullover kézisúlyzóval': 'pullover', 'Rack pull': 'rack_pull',
  'Segített húzódzkodás (társ / lábtámasz)': 'assisted_pullup|none', 'Superman': 'superman', 'T-rúd evezés': 'bent_row',
  'Vállvonogatás kézisúlyzóval': 'shrug', 'Vállvonogatás rúddal': 'shrug', 'Állúhúzás (fordított fogás)': 'pullup', 'Ülő evezés csigán': 'h_pull',
  'Hiperextenzió': 'hyperext',
  // kar
  'Alkarforgatás kézisúlyzóval': 'forearm_rot', 'Bayesian bicepsz csigán': 'bayesian', 'Bicepsz hajlítás csigán': 'biceps',
  'Bicepsz hajlítás kézisúlyzóval': 'biceps', 'Bicepsz hajlítás rúddal': 'biceps', 'Csuklóhajlítás': 'forearm',
  'Csuklóhajlítás háta mögött': 'wrist_behind', 'Csuklóhajlítás kézisúlyzóval': 'forearm', 'Csuklóhenger (wrist roller)': 'wrist_roller|none',
  'EZ-rudas bicepsz hajlítás': 'biceps', 'Egykaros tricepsz letolás': 'triceps', 'Egykezes függés': 'grip',
  'Fej feletti tricepsz kézisúlyzóval': 'overhead_triceps', 'Fej feletti tricepsz nyújtás csigán': 'overhead_triceps_cable',
  'Ferde padon bicepsz hajlítás': 'incline_curl', 'Fordított csuklóhajlítás': 'forearm', 'Fordított fogású hajlítás': 'biceps',
  'Francia nyomás': 'skullcrusher', 'Gyémánt fekvőtámasz': 'pushup', 'Holt függés (dead hang)': 'grip', 'Kalapács bicepsz': 'biceps',
  'Koncentrált bicepsz': 'concentration', 'Kézierősítő szorítás': 'gripper|none', 'Kötél kalapács csigán': 'biceps',
  'Padon tolódzkodás': 'bench_dip', 'Scott-gép (bicepszgép)': 'preacher', 'Scott-padon hajlítás': 'preacher',
  'Tricepsz kinyújtás (kickback)': 'kickback', 'Tricepsz letolás csigán': 'triceps', 'Tricepsz letolás kötéllel': 'triceps',
  'Tricepszgép': 'triceps_machine', 'Tárcsacsípés (plate pinch)': 'pinch|none', 'Törölközős függés': 'grip', 'Zottman bicepsz': 'biceps',
  // kardió
  'Air bike (assault bike)': 'air_bike|none', 'Elliptikus tréner': 'walk|none', 'Evezőpad (ergométer)': 'rower|kábel', 'Futás': 'run',
  'Futópad': 'treadmill|none', 'Gyaloglás': 'walk', 'Kerékpározás (szabadtéri)': 'bike', 'Kötélhullámzás (battle rope)': 'battle_rope',
  'Lépcsőzőgép': 'stair|none', 'SkiErg': 'skierg|kábel', 'Szobabicikli': 'bike|none', 'Terpeszugrás (jumping jack)': 'jumping_jack',
  'Túrázás': 'hike', 'Ugrókötél': 'jump_rope', 'Úszás': 'swim',
  // láb
  'Belt squat': 'sumo_squat|none', 'Bolgár guggolás': 'bulgarian', 'Combközelítő gép': 'adductor', 'Combtávolító gép': 'abductor',
  'Csípőemelés (hip thrust)': 'glute', 'Csípőemelés gépen': 'glute', 'Dobozra ugrás (box jump)': 'box_jump', 'Egylábas román felhúzás': 'single_leg_rdl',
  'Egylábas vádliemelés kézisúlyzóval': 'calf', 'Falnál ülés (wall sit)': 'wall_sit', 'Farizom híd': 'glute_bridge',
  'Farizomgép (glute kickback)': 'glute_kickback', 'Fellépés padra': 'step_up', 'Front guggolás': 'front_squat', 'Good morning': 'good_morning',
  'Guggolás (rúd)': 'squat', 'Guggolás Smith-gépen': 'squat|rúd', 'Guggolás saját testsúllyal': 'bw_squat', 'Hack guggolás gépen': 'hack_squat',
  'Hátrafelé kitörés': 'lunge_back', 'Kitörés kézisúlyzóval': 'lunge', 'Kitörés rúddal': 'lunge', 'Kopenhágai plank': 'copenhagen',
  'Kábeles hátrarúgás': 'cable_kickback', 'Kábeles pull-through': 'pull_through', 'Lábhajlítás gépen': 'ham_curl', 'Lábnyújtás gépen': 'quad_iso',
  'Lábtolás gépen': 'leg_press', 'Nordic hamstring': 'nordic', 'Nyújtott lábú felhúzás': 'hinge', 'Oldalkitörés': 'lateral_lunge',
  'Pendulum guggolás': 'hack_squat', 'Pisztolyguggolás': 'pistol', 'Román felhúzás': 'hinge', 'Román felhúzás kézisúlyzóval': 'hinge',
  'Serleg guggolás (goblet)': 'front_squat', 'Sissy guggolás': 'sissy', 'Szumó felhúzás': 'deadlift', 'Szumó guggolás kézisúlyzóval': 'sumo_squat',
  'Sétáló kitörés': 'lunge', 'Trap bar felhúzás': 'deadlift', 'Ugró guggolás': 'jump', 'Vádliemelés Smith-gépen': 'calf_bar|rúd',
  'Vádliemelés gépen': 'calf_bar|none', 'Vádliemelés lábtoló gépen': 'leg_press_calf', 'Vádliemelés saját testsúllyal': 'calf',
  'Álló egylábas lábhajlítás': 'standing_ham_curl', 'Ülő lábhajlítás gépen': 'seated_ham_curl', 'Ülő vádliemelés gépen': 'seated_calf',
  // mell
  'Alsó csigás tárogatás': 'cable_fly_low', 'Fekvenyomás': 'h_push', 'Fekvenyomás Smith-gépen': 'h_push|rúd', 'Fekvenyomás kézisúlyzóval': 'h_push',
  'Fekvőtámasz': 'pushup', 'Felső csigás tárogatás': 'cable_fly_high', 'Ferde fekvenyomás': 'incline_push', 'Ferde fekvenyomás Smith-gépen': 'incline_push|rúd',
  'Ferde fekvőtámasz (kéz magasan)': 'incline_pushup', 'Ferde mellgép': 'seated_push_incline', 'Ferde nyomás kézisúlyzóval': 'incline_push',
  'Ferde tárogatás kézisúlyzóval': 'incline_fly', 'Hammer Strength mellnyomás': 'seated_push', 'Kábeles mellnyomás': 'cable_press',
  'Kábeles tárogatás': 'cable_fly_high', 'Lábemelt fekvőtámasz': 'decline_pushup', 'Mellgép (chest press)': 'seated_push',
  'Negatív fekvenyomás': 'decline_bench', 'Segített tolódzkodás gépen': 'assisted_dip', 'Svéd fekvőtámasz (szűk)': 'pushup',
  'Szűk fogású fekvenyomás': 'h_push', 'Tolódzkodás': 'dip', 'Tolódzkodó gép': 'dip_machine', 'Tárogatás gépen (pec deck)': 'pec_deck',
  'Tárogatás kézisúlyzóval': 'chest_fly', 'Térdelő fekvőtámasz': 'knee_pushup', 'Landmine nyomás': 'landmine',
  // váll
  'Arnold-nyomás': 'seated_press', 'Döntött törzsű oldalemelés': 'bent_lateral', 'Előreemelés csigán': 'front_raise', 'Előreemelés kézisúlyzóval': 'front_raise',
  'Face pull': 'rear_delt', 'Fej feletti hordás': 'overhead_carry', 'Fordított tárogatás gépen': 'reverse_pec', 'Gumiszalag széthúzás': 'pull_apart|none',
  'Hátsó váll keresztező csigán': 'pull_apart', 'Kézenállás fekvőtámasz': 'handstand_pushup', 'Külső rotáció csigán': 'external_rot',
  'Oldalemelés': 'lateral', 'Oldalemelés csigán': 'lateral', 'Oldalemelő gép': 'lateral_seated', 'Pike fekvőtámasz': 'pike_pushup',
  'Vállból nyomás kézisúlyzóval': 'v_push', 'Vállból nyomás rúddal': 'v_push', 'Vállnyomás Smith-gépen': 'seated_press|rúd', 'Vállnyomó gép': 'seated_press',
  'Y-T-W emelés': 'ytw', 'Állig húzás': 'upright_row', 'Ülő vállnyomás rúddal': 'seated_press',
}

FIGS.ab_wheel = {
  a: { head: [58, 42], sh: [50, 48], el: [52, 64], ha: [52, 82], hip: [36, 66], ...KNEEL, kn: [34, 90], ft: [18, 90] },
  b: { head: [74, 66], sh: [66, 72], el: [78, 78], ha: [88, 82], hip: [44, 80], ...KNEEL, kn: [34, 90], ft: [18, 90] },
  arrow: { from: [56, 92], to: [90, 92], both: true },
  hand: 'wheel',
  props: [floor],
}
