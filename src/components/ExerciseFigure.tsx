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

import { BY_NAME, FIGS, type Fig, type P, type Pose } from './figureData'

const MUSCLE_FALLBACK: Record<string, string> = {
  mell: 'h_push', hát: 'h_pull', váll: 'v_push', kar: 'biceps', láb: 'squat', has: 'core', kardió: 'run', egyéb: 'full_body',
}

/** Melyik rajz illik a gyakorlathoz (névből, mozgásmintából, eszközből). */
export function figureKey(ex: Exercise): string {
  return figureSpec(ex).key
}

/** A rajz kulcsa és a kézben rajzolt eszköz (a névhez rendelt rajz felülírhatja az eszközt). */
function figureSpec(ex: Exercise): { key: string; gear: string } {
  const own = BY_NAME[ex.name]
  if (own) {
    const [key, gear] = own.split('|')
    if (FIGS[key]) return { key, gear: gear ?? ex.equipment }
  }
  return { key: guessKey(ex), gear: ex.equipment }
}

/** Saját (nem alap) gyakorlatokhoz: névből, mozgásmintából, eszközből tippel. */
function guessKey(ex: Exercise): string {
  const n = ex.name.toLowerCase()
  if (/fekvőtámasz/.test(n) && !/kézenállás/.test(n)) return 'pushup'
  if (/oldalsó plank/.test(n)) return 'side_plank'
  if (/plank/.test(n)) return 'plank'
  if (/hollow/.test(n)) return 'hollow'
  if (/falnál ülés/.test(n)) return 'wall_sit'
  if (/l-ülés/.test(n)) return 'l_sit'
  if (/farmer|hordás/.test(n)) return 'carry'
  if (/futópad/.test(n)) return 'treadmill'
  if (/lépcső/.test(n)) return 'stair'
  if (/gyalog|túráz|elliptikus/.test(n)) return 'walk'
  if (/futás/.test(n)) return 'run'
  if (/bicikli|kerékpár|air bike/.test(n)) return 'bike'
  if (/úszás/.test(n)) return 'swim'
  if (/ugrókötél/.test(n)) return 'jump_rope'
  if (/box jump|dobozra/.test(n)) return 'box_jump'
  if (/burpee/.test(n)) return 'burpee'
  if (/jumping|terpesz/.test(n)) return 'jumping_jack'
  if (/ugró/.test(n)) return 'jump'
  if (/evezőpad/.test(n)) return 'rower'
  if (/skierg/.test(n)) return 'skierg'
  if (/felhúzás/.test(n) && !/román|nyújtott|egylábas/.test(n)) return 'deadlift'
  if (/kitörés/.test(n) && /hátra/.test(n)) return 'lunge_back'
  if (/húzódzkod|állúhúzás|függés|lapockahúzás/.test(n) && !/gép|ausztrál/.test(n)) return /lapocka|aktív/.test(n) ? 'scap' : /függés/.test(n) ? 'grip' : 'pullup'
  if (/lábemelés függésben/.test(n)) return 'hanging_leg_raise'
  if (/térdemelés függésben/.test(n)) return 'hanging_knee_raise'
  if (/ablaktörlő/.test(n)) return 'wiper'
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
function Gear({ gear, p, anchor, ghost, hands2, from = 'ha' }: { gear: string; p: Pose; anchor?: P; ghost?: boolean; hands2?: boolean; from?: 'ha' | 'ft2' }) {
  const c = ghost ? '#3f3f46' : '#e4e4e7'
  const hands: P[] = [p.ha, ...(hands2 && p.ha2 ? [p.ha2] : [])]
  switch (gear) {
    case 'rúd':
      return <>{hands.map((h, i) => <circle key={i} cx={h[0]} cy={h[1]} r="6.5" fill="none" stroke={c} strokeWidth="2.2" />)}</>
    case 'kézisúlyzó':
      return <>{hands.map((h, i) => <g key={i} stroke={c} strokeWidth="2" fill={ghost ? 'none' : '#e4e4e7'}><rect x={h[0] - 5} y={h[1] - 2} width="3" height="4" rx="1" /><rect x={h[0] + 2} y={h[1] - 2} width="3" height="4" rx="1" /></g>)}</>
    case 'kettlebell':
      return <>{hands.map((h, i) => <g key={i} stroke={c} strokeWidth="2" fill="none"><circle cx={h[0]} cy={h[1] + 5} r="4" /><path d={`M${h[0] - 2.5},${h[1] + 2} Q${h[0]},${h[1] - 3} ${h[0] + 2.5},${h[1] + 2}`} /></g>)}</>
    case 'kábel':
      if (!anchor) return null
      {
      const src = from === 'ft2' && p.ft2 ? p.ft2 : p.ha
      return <>
        <line x1={src[0]} y1={src[1]} x2={anchor[0]} y2={anchor[1]} stroke={ghost ? '#3f3f46' : '#71717a'} strokeWidth="1.2" strokeDasharray={ghost ? '2 2' : undefined} />
        {!ghost && <circle cx={anchor[0]} cy={anchor[1]} r="2.6" fill="none" stroke="#71717a" strokeWidth="1.4" />}
      </>
      }
    default:
      return null
  }
}

/** Kézben tartott, nem eszközlistás kellék: labda, hasgörgő, gumiszalag, tárcsa, landmine-rúd. */
function HandItem({ f, p, ghost }: { f: Fig; p: Pose; ghost?: boolean }) {
  const c = ghost ? '#3f3f46' : '#e4e4e7'
  const h = p.ha
  switch (f.hand) {
    case 'ball':
      return <circle cx={h[0]} cy={h[1] - 2} r="5.5" fill="none" stroke={c} strokeWidth="2" />
    case 'wheel':
      return <circle cx={h[0]} cy={h[1] + 4} r="5" fill="none" stroke={c} strokeWidth="2" />
    case 'band':
      return p.ha2 ? <line x1={h[0]} y1={h[1]} x2={p.ha2[0]} y2={p.ha2[1]} stroke={ghost ? '#3f3f46' : '#71717a'} strokeWidth="1.6" /> : null
    case 'plate':
      return <rect x={h[0] - 4} y={h[1] - 1} width="8" height="12" rx="2" fill="none" stroke={c} strokeWidth="2" />
    case 'landmine':
      return <line x1={h[0]} y1={h[1]} x2="6" y2="92" stroke={c} strokeWidth="2.2" strokeLinecap="round" />
    default:
      return null
  }
}

const TWO_HANDS = new Set(['lateral', 'lateral_seated', 'bent_lateral', 'pull_apart', 'ytw'])

function cableAnchor(f: Fig): P {
  if (f.anchor) return f.anchor
  const sa = f.cableFrom === 'ft2' && f.a.ft2 ? f.a.ft2 : f.a.ha
  const sb = f.cableFrom === 'ft2' && f.b.ft2 ? f.b.ft2 : f.b.ha
  const dx = sa[0] - sb[0], dy = sa[1] - sb[1]
  const len = Math.hypot(dx, dy) || 1
  const k = 26 / len
  return [Math.max(3, Math.min(97, sa[0] + dx * k)), Math.max(-3, Math.min(97, sa[1] + dy * k))]
}

export default function ExerciseFigure({ ex, className = 'h-11 w-11', detailed = false }: { ex: Exercise; className?: string; detailed?: boolean }) {
  const { key, gear } = figureSpec(ex)
  const f = FIGS[key] ?? FIGS.full_body
  const hl = targetsOf(ex)
  const anchor = gear === 'kábel' ? cableAnchor(f) : undefined
  const two = TWO_HANDS.has(key)
  const from = f.cableFrom
  const ar = f.arrow
  const id = `arw-${detailed ? 'd' : 's'}`
  return (
    <svg viewBox="0 -6 100 106" className={className} role="img" aria-label={`${ex.name} kivitelezése`}>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 Z" fill="#f4f4f5" />
        </marker>
      </defs>
      {(f.props ?? []).map((d, i) => <path key={i} d={d} fill="none" stroke="#52525b" strokeWidth="2" strokeLinecap="round" />)}
      {gear === 'gép' && <g stroke="#52525b" strokeWidth="1.4" fill="none"><rect x="86" y="18" width="10" height="74" rx="1.5" />{[30, 40, 50, 60, 70, 80].map((y) => <line key={y} x1="86" y1={y} x2="96" y2={y} />)}</g>}
      {!f.hold && <><Body p={f.a} hl={hl} ghost /><Gear gear={gear} p={f.a} anchor={anchor} ghost hands2={two} from={from} /><HandItem f={f} p={f.a} ghost /></>}
      <Body p={f.b} hl={hl} />
      <Gear gear={gear} p={f.b} anchor={anchor} hands2={two} from={from} />
      <HandItem f={f} p={f.b} />
      {ar && (
        <path
          d={`M${ar.from[0]},${ar.from[1]} Q${(ar.from[0] + ar.to[0]) / 2 + (ar.bend ?? 0)},${(ar.from[1] + ar.to[1]) / 2 + (ar.bend ?? 0)} ${ar.to[0]},${ar.to[1]}`}
          fill="none" stroke="#f4f4f5" strokeWidth={detailed ? 1.6 : 2.2} strokeLinecap="round" markerEnd={`url(#${id})`} markerStart={ar.both ? `url(#${id})` : undefined}
        />
      )}
      {f.hold && <g stroke="#f4f4f5" strokeWidth="1.6" fill="none"><circle cx="88" cy="4" r="7" /><path d="M88,0 L88,4 L91,6" /></g>}
    </svg>
  )
}
