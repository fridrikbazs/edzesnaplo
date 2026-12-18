import type { ReactNode } from 'react'
import { LEVELS, MUSCLES, type MuscleId, type MuscleResult } from '../lib/strength'

const NO_DATA = '#26262b'

export type Highlight = Partial<Record<MuscleId | 'forearms', 'primary' | 'secondary'>>

type Props = {
  results?: Record<MuscleId, MuscleResult>
  selected?: MuscleId | null
  onSelect?: (m: MuscleId) => void
  /** Gyakorlat bemutatásához: a fő célizom élénkzöld, a segítő izmok halványabb zöld. */
  highlight?: Highlight
  /** Csak az egyik nézet (pl. piktogramhoz). */
  view?: 'both' | 'front' | 'back'
  /** Egy nézetnél: csak a felsőtest vagy az alsótest (kis ikonokhoz). */
  zoom?: 'upper' | 'lower'
  className?: string
}

const HL = { primary: '#34d399', secondary: '#1f6b52' }

/**
 * Anatómiai stílusú emberi alak elölről és hátulról.
 * Az izmok szintenként színezettek, a mért izmok enyhén világítanak.
 * Minden figura a saját 200×420-as koordinátarendszerében van, x=100 a középvonal.
 */
export default function BodyMap({ results, selected = null, onSelect, highlight, view = 'both', zoom, className }: Props) {
  const color = (m: MuscleId) => {
    if (highlight) return highlight[m] ? HL[highlight[m]!] : null
    const l = results?.[m].level
    return l == null ? null : LEVELS[l].color
  }

  const muscle = (m: MuscleId, shapes: ReactNode, key: string) => {
    const c = color(m)
    const dim = selected != null && selected !== m
    return (
      <g
        key={key}
        role={onSelect ? 'button' : undefined}
        aria-label={MUSCLES[m]}
        onClick={onSelect ? () => onSelect(m) : undefined}
        style={{ cursor: onSelect ? 'pointer' : undefined, transition: 'opacity 150ms' }}
        opacity={dim ? 0.45 : 1}
        filter={c && !dim ? 'url(#bm-glow)' : undefined}
      >
        <title>{MUSCLES[m]}</title>
        <g fill={c ?? NO_DATA} stroke="#000" strokeWidth="1.2" strokeLinejoin="round">{shapes}</g>
        {/* fényes él a plasztikusságért */}
        <g fill="url(#bm-sheen)" pointerEvents="none">{shapes}</g>
        {selected === m && <g fill="none" stroke="#fff" strokeWidth="1.6" pointerEvents="none">{shapes}</g>}
      </g>
    )
  }
  const mirror = (node: ReactNode) => <g transform="translate(200,0) scale(-1,1)">{node}</g>
  const both = (m: MuscleId, shapes: ReactNode, key: string) => (
    <g key={key}>
      {muscle(m, shapes, `${key}-l`)}
      {mirror(muscle(m, shapes, `${key}-r`))}
    </g>
  )

  const halfSilhouette = (
    <>
      {/* törzs fele */}
      <path d="M100,56 L92,57 Q80,62 66,66 Q52,70 49,86 Q46,100 46,112 Q44,130 42,150 Q38,172 35,198 Q34,208 38,214 Q44,214 46,206 Q50,184 56,160 Q60,146 62,128 Q66,150 68,178 Q66,196 66,208 Q62,246 66,286 Q66,300 68,312 Q64,334 70,366 L72,380 Q66,388 72,392 L88,392 Q92,386 88,378 Q90,350 90,330 Q92,312 92,298 Q96,260 98,222 L100,214 Z" />
    </>
  )
  const silhouette = (
    <g fill="url(#bm-skin)" stroke="rgba(255,255,255,0.09)" strokeWidth="1">
      <ellipse cx="100" cy="30" rx="15" ry="19" />
      <path d="M92,44 L108,44 L110,58 L90,58 Z" />
      {halfSilhouette}
      {mirror(halfSilhouette)}
    </g>
  )

  // --- közös formák ---
  const deltoid = <path d="M70,66 Q56,65 50,80 Q48,94 54,106 Q60,94 64,86 Q68,76 76,70 Z" />
  const upperArm = <path d="M55,106 Q47,118 47,134 Q48,146 54,152 Q61,140 62,124 Q62,112 55,106 Z" />
  const forearm = <path d="M47,154 Q41,172 39,196 L46,198 Q53,178 58,156 Z" />
  const forearmFill = highlight?.forearms ? HL[highlight.forearms] : '#1c1c20'

  const front = (
    <g>
      {silhouette}
      {/* nem mért, díszítő részek */}
      <g fill={forearmFill} stroke="#000" strokeWidth="1">{forearm}{mirror(forearm)}</g>
      <g fill="#1c1c20" stroke="#000" strokeWidth="1">
        <path d="M97,206 Q92,232 96,262 L99,262 L99,206 Z" />{mirror(<path d="M97,206 Q92,232 96,262 L99,262 L99,206 Z" />)}
        <path d="M82,300 Q86,326 84,352 L88,352 Q92,326 90,300 Z" />{mirror(<path d="M82,300 Q86,326 84,352 L88,352 Q92,326 90,300 Z" />)}
      </g>
      {both('shoulders', deltoid, 'f-delt')}
      {both('chest', <path d="M99,72 L99,110 Q88,116 76,111 Q63,105 61,92 Q64,78 78,72 Q90,68 99,72 Z" />, 'f-pec')}
      {both('biceps', upperArm, 'f-bi')}
      {both('abs', <>
        <rect x="87" y="115" width="12" height="15" rx="4" />
        <rect x="87" y="132" width="12" height="15" rx="4" />
        <rect x="87" y="149" width="12" height="15" rx="4" />
        <path d="M87,166 L99,166 L99,192 Q92,188 88,180 Z" />
        <path d="M75,114 Q70,140 75,168 L85,178 L85,118 Z" />
      </>, 'f-abs')}
      {both('quads', <>
        <path d="M70,206 Q62,240 67,280 Q72,290 79,286 Q77,246 81,210 Z" />
        <path d="M82,208 Q78,246 81,284 Q88,292 94,280 Q98,246 95,212 Z" />
        <path d="M88,270 Q84,288 92,294 Q99,286 96,270 Z" />
      </>, 'f-quad')}
      {both('calves', <path d="M71,302 Q65,326 71,352 L80,352 Q83,326 80,302 Z" />, 'f-calf')}
    </g>
  )

  const back = (
    <g>
      {silhouette}
      <g fill={forearmFill} stroke="#000" strokeWidth="1">{forearm}{mirror(forearm)}</g>
      {muscle('back', <path d="M100,52 Q88,60 72,67 Q86,74 92,92 L100,124 L108,92 Q114,74 128,67 Q112,60 100,52 Z" />, 'b-trap')}
      {both('back', <>
        <path d="M74,86 Q61,104 65,130 Q71,152 90,166 L98,170 L98,128 Q90,106 74,86 Z" />
        <path d="M93,130 L99,130 L99,184 L91,184 Q89,156 93,130 Z" />
      </>, 'b-lat')}
      {both('shoulders', deltoid, 'b-delt')}
      {both('triceps', upperArm, 'b-tri')}
      {both('glutes', <path d="M99,186 Q80,180 72,196 Q69,214 81,222 Q94,227 99,218 Z" />, 'b-glute')}
      {both('hamstrings', <>
        <path d="M70,228 Q63,256 69,286 L81,290 Q83,258 83,230 Z" />
        <path d="M86,230 Q85,260 88,290 L97,288 Q100,258 97,228 Z" />
      </>, 'b-ham')}
      {both('calves', <>
        <path d="M72,300 Q63,322 71,350 Q77,357 82,348 Q86,322 84,300 Z" />
        <path d="M86,300 Q84,322 88,348 Q94,354 96,346 Q100,322 94,300 Z" />
      </>, 'b-calf')}
    </g>
  )

  const defs = (
    <defs>
        <radialGradient id="bm-spot" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.10" />
          <stop offset="60%" stopColor="#34d399" stopOpacity="0.02" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bm-skin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1b1b1f" />
          <stop offset="100%" stopColor="#0e0e10" />
        </linearGradient>
        <linearGradient id="bm-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="45%" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.25" />
        </linearGradient>
        <filter id="bm-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="blur" />
          <feColorMatrix in="blur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.4 0" result="soft" />
          <feMerge><feMergeNode in="soft" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <pattern id="bm-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20,0 L0,0 0,20" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="1" />
        </pattern>
      </defs>
  )

  if (view !== 'both')
    return (
      <svg viewBox={zoom === 'upper' ? '34 50 132 160' : zoom === 'lower' ? '50 178 100 200' : '28 0 144 400'} className={className} role="img" aria-hidden>
        {defs}
        {view === 'front' ? front : back}
      </svg>
    )

  return (
    <svg viewBox="0 0 400 425" className={className ?? 'mx-auto w-full max-w-md select-none'} role="img" aria-label="Izomtérkép elölről és hátulról">
      {defs}
      <rect width="400" height="425" fill="url(#bm-grid)" />
      <ellipse cx="200" cy="200" rx="200" ry="210" fill="url(#bm-spot)" />
      <ellipse cx="100" cy="396" rx="38" ry="5" fill="#000" opacity="0.6" />
      <ellipse cx="300" cy="396" rx="38" ry="5" fill="#000" opacity="0.6" />
      <g>{front}</g>
      <g transform="translate(200,0)">{back}</g>
      <text x="100" y="418" textAnchor="middle" fontSize="10" letterSpacing="2" fill="#71717a">ELÖL</text>
      <text x="300" y="418" textAnchor="middle" fontSize="10" letterSpacing="2" fill="#71717a">HÁTUL</text>
    </svg>
  )
}

export function LevelLegend() {
  return (
    <div className="mt-2 grid grid-cols-6 gap-1 text-[10px] text-zinc-400">
      {LEVELS.map((l, i) => (
        <div key={l.name} className="flex flex-col items-center gap-1">
          {/* SVG-ként rajzolva: a telefonos böngészők sötét módja a HTML háttérszíneket sötétíti, az SVG-t nem */}
          <svg width="100%" height="16" aria-hidden="true">
            <rect width="100%" height="16" rx="8" fill={l.color} />
            <text x="50%" y="12" textAnchor="middle" fontSize="10" fontWeight="700" fill="#000">{i + 1}</text>
          </svg>
          {l.name}
        </div>
      ))}
      <div className="flex flex-col items-center gap-1">
        <svg width="100%" height="16" aria-hidden="true"><rect width="100%" height="16" rx="8" fill={NO_DATA} /></svg>
        Nincs adat
      </div>
    </div>
  )
}
