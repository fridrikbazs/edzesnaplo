import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { fmtWeek } from '../lib/format'
import type { Member } from '../lib/types'
import type { Row } from '../lib/stats'

const AXIS = { stroke: '#52525b', tick: { fill: '#a1a1aa', fontSize: 11 }, tickLine: false }
const GRID = <CartesianGrid stroke="#27272a" vertical={false} />
const TIP = {
  contentStyle: { background: '#18181b', border: '1px solid #3f3f46', borderRadius: 12, fontSize: 13 },
  labelStyle: { color: '#a1a1aa' },
  itemStyle: { color: '#f4f4f5', padding: 0 },
  cursor: { stroke: '#52525b', fill: 'rgba(255,255,255,0.04)' },
}

const compact = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('hu-HU', { maximumFractionDigits: 1 })}k` : v.toLocaleString('hu-HU'))

const fmtNum = (v: unknown, unit: string) =>
  typeof v === 'number' ? `${v.toLocaleString('hu-HU', { maximumFractionDigits: 1 })}${unit ? ` ${unit}` : ''}` : '–'

/** Jelmagyarázat: a sorozat színe mellett a név (szöveg mindig a szöveg színével). */
export function Legend({ members }: { members: Member[] }) {
  if (members.length < 2) return null
  return (
    <div className="mt-1 flex flex-wrap gap-3 text-xs text-zinc-300">
      {members.map((m) => (
        <span key={m.id} className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded" style={{ background: m.color, height: 3 }} />{m.name}
        </span>
      ))}
    </div>
  )
}

export function WeeklyLines({ data, members, unit = '', height = 220 }: { data: Row[]; members: Member[]; unit?: string; height?: number }) {
  return (
    <>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          {GRID}
          <XAxis dataKey="week" tickFormatter={fmtWeek} {...AXIS} minTickGap={16} />
          <YAxis {...AXIS} width={44} axisLine={false} allowDecimals={false} domain={['auto', 'auto']} tickFormatter={compact} />
          <Tooltip {...TIP} labelFormatter={(l) => `${fmtWeek(String(l))} hét`} formatter={(v, n) => [fmtNum(v, unit), members.find((m) => m.id === n)?.name ?? n]} />
          {members.map((m) => (
            <Line key={m.id} dataKey={m.id} name={m.id} stroke={m.color} strokeWidth={2} connectNulls
              dot={{ r: 4, strokeWidth: 2, stroke: '#18181b', fill: m.color }} activeDot={{ r: 5 }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <Legend members={members} />
    </>
  )
}

export function WeeklyBars({ data, members, unit = '', height = 200 }: { data: Row[]; members: Member[]; unit?: string; height?: number }) {
  return (
    <>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barGap={2} barCategoryGap="20%">
          {GRID}
          <XAxis dataKey="week" tickFormatter={fmtWeek} {...AXIS} minTickGap={16} />
          <YAxis {...AXIS} width={44} axisLine={false} allowDecimals={false} tickFormatter={compact} />
          <Tooltip {...TIP} labelFormatter={(l) => `${fmtWeek(String(l))} hét`} formatter={(v, n) => [fmtNum(v, unit), members.find((m) => m.id === n)?.name ?? n]} />
          {members.map((m) => (
            <Bar key={m.id} dataKey={m.id} name={m.id} fill={m.color} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <Legend members={members} />
    </>
  )
}

export function CategoryBars({ data, members, categoryKey, unit = '' }: {
  data: Record<string, number | string>[]; members: Member[]; categoryKey: string; unit?: string
}) {
  const h = Math.max(120, data.length * (members.length * 10 + 18) + 30)
  return (
    <>
      <ResponsiveContainer width="100%" height={h}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 4 }} barGap={2} barCategoryGap={8}>
          <CartesianGrid stroke="#27272a" horizontal={false} />
          <XAxis type="number" {...AXIS} allowDecimals={false} />
          <YAxis type="category" dataKey={categoryKey} {...AXIS} width={64} axisLine={false} />
          <Tooltip {...TIP} formatter={(v, n) => [fmtNum(v, unit), members.find((m) => m.id === n)?.name ?? n]} />
          {members.map((m) => (
            <Bar key={m.id} dataKey={m.id} name={m.id} fill={m.color} radius={[0, 4, 4, 0]} maxBarSize={14} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <Legend members={members} />
    </>
  )
}
