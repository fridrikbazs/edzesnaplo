import type { ReactNode } from 'react'
import { LEVELS, MUSCLES, type MuscleId, type MuscleResult } from '../lib/strength'

const NO_DATA = '#3f3f46'
const SKIN = '#202024'
const OUTLINE = '#3a3a40'

type Props = {
  results: Record<MuscleId, MuscleResult>
  selected: MuscleId | null
  onSelect: (m: MuscleId) => void
}

/** Stilizált emberi alak elölről és hátulról, izomcsoportonként színezve. */
export default function BodyMap({ results, selected, onSelect }: Props) {
  const fill = (m: MuscleId) => {
    const l = results[m].level
    return l == null ? NO_DATA : LEVELS[l].color
  }
  const muscle = (m: MuscleId, shape: ReactNode, key: string) => (
    <g
      key={key}
      role="button"
      aria-label={MUSCLES[m]}
      onClick={() => onSelect(m)}
      style={{ cursor: 'pointer' }}
      fill={fill(m)}
      fillOpacity={selected && selected !== m ? 0.55 : 0.95}
      stroke={selected === m ? '#fafafa' : '#09090b'}
      strokeWidth={selected === m ? 2 : 1.5}
    >
      <title>{MUSCLES[m]}</title>
      {shape}
    </g>
  )
  /** A bal oldali alakzatot a tükörképével együtt rajzolja ki. */
  const both = (m: MuscleId, shape: ReactNode, key: string) => (
    <g key={key}>
      {muscle(m, shape, `${key}-l`)}
      <g transform="translate(200,0) scale(-1,1)">{muscle(m, shape, `${key}-r`)}</g>
    </g>
  )

  const silhouette = (
    <g fill={SKIN} stroke={OUTLINE} strokeWidth="1.5">
      <circle cx="100" cy="32" r="18" />
      <rect x="92" y="48" width="16" height="14" rx="4" />
      <path d="M62,64 Q100,54 138,64 L142,110 Q134,150 130,178 L70,178 Q66,150 58,110 Z" />
      <path d="M70,176 L130,176 L134,198 L100,208 L66,198 Z" />
      {[false, true].map((mirror) => (
        <g key={String(mirror)} transform={mirror ? 'translate(200,0) scale(-1,1)' : undefined}>
          <path d="M60,66 Q44,72 41,100 L38,142 L55,145 L63,104 Z" />
          <path d="M38,144 L32,198 L45,200 L55,147 Z" />
          <circle cx="38" cy="208" r="7" />
          <path d="M67,196 Q63,242 72,288 L97,288 Q101,244 100,206 Z" />
          <path d="M72,290 Q70,332 77,372 L92,372 Q97,332 97,290 Z" />
          <ellipse cx="84" cy="379" rx="11" ry="5" />
        </g>
      ))}
    </g>
  )

  const front = (
    <g>
      {silhouette}
      {both('shoulders', <ellipse cx="60" cy="77" rx="13" ry="11" />, 'f-delt')}
      {both('chest', <path d="M98,70 Q80,67 69,78 Q64,96 74,106 Q88,111 98,104 Z" />, 'f-chest')}
      {both('biceps', <ellipse cx="50" cy="113" rx="8" ry="18" transform="rotate(8 50 113)" />, 'f-bi')}
      {muscle('abs', <rect x="86" y="110" width="28" height="60" rx="9" />, 'f-abs')}
      {both('quads', <path d="M70,206 Q67,246 76,282 L94,282 Q99,246 98,212 Z" />, 'f-quad')}
      {both('calves', <ellipse cx="84" cy="326" rx="8" ry="24" />, 'f-calf')}
    </g>
  )

  const back = (
    <g>
      {silhouette}
      {muscle('back', <path d="M100,58 L78,70 Q90,94 100,120 Q110,94 122,70 Z" />, 'b-traps')}
      {both('back', <path d="M75,86 Q63,112 73,150 L96,162 L98,124 Q88,102 75,86 Z" />, 'b-lat')}
      {both('shoulders', <ellipse cx="60" cy="77" rx="13" ry="11" />, 'b-delt')}
      {both('triceps', <ellipse cx="50" cy="113" rx="8" ry="18" transform="rotate(8 50 113)" />, 'b-tri')}
      {both('glutes', <ellipse cx="86" cy="191" rx="15" ry="15" />, 'b-glute')}
      {both('hamstrings', <path d="M70,210 Q67,248 76,284 L94,284 Q99,248 98,214 Z" />, 'b-ham')}
      {both('calves', <ellipse cx="84" cy="322" rx="10" ry="26" />, 'b-calf')}
    </g>
  )

  return (
    <svg viewBox="0 0 400 410" className="mx-auto w-full max-w-md" role="img" aria-label="Izomtérkép elölről és hátulról">
      <g>{front}</g>
      <g transform="translate(200,0)">{back}</g>
      <text x="100" y="402" textAnchor="middle" fontSize="12" fill="#a1a1aa">Elöl</text>
      <text x="300" y="402" textAnchor="middle" fontSize="12" fill="#a1a1aa">Hátul</text>
    </svg>
  )
}

export function LevelLegend() {
  return (
    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-zinc-300">
      {LEVELS.map((l) => (
        <span key={l.name} className="flex items-center gap-1">
          <span className="h-3 w-3 rounded-sm" style={{ background: l.color }} />{l.name}
        </span>
      ))}
      <span className="flex items-center gap-1">
        <span className="h-3 w-3 rounded-sm" style={{ background: NO_DATA }} />Nincs adat
      </span>
    </div>
  )
}
