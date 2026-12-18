import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Exercise } from '../lib/types'
import { fmtValue, type Point } from '../lib/recordsWall'

const AXIS = { stroke: '#52525b', tick: { fill: '#a1a1aa', fontSize: 11 }, tickLine: false }
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('hu-HU', { month: 'numeric', day: 'numeric' })

/** Egy gyakorlat fejlődése alkalmanként; a csúcsjavítások teli zöld pöttyel. */
export default function RecordChart({ ex, points, color = '#34d399', height = 180 }: { ex: Exercise; points: Point[]; color?: string; height?: number }) {
  if (points.length < 2) return <p className="text-xs text-zinc-500">A grafikonhoz legalább két alkalom kell.</p>
  const data = points.map((p) => ({ ...p, t: Date.parse(p.date) }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="#27272a" vertical={false} />
        <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={(t) => shortDate(new Date(t).toISOString())} {...AXIS} minTickGap={24} />
        <YAxis {...AXIS} width={44} axisLine={false} domain={['auto', 'auto']} allowDecimals={false}
          tickFormatter={(v) => (ex.tracking_type === 'distance_time' ? (v / 1000).toLocaleString('hu-HU', { maximumFractionDigits: 1 }) : ex.tracking_type === 'time' ? `${Math.round(v / 60)}′` : String(v))} />
        <Tooltip
          contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: 12, fontSize: 13 }}
          labelStyle={{ color: '#a1a1aa' }} itemStyle={{ color: '#f4f4f5', padding: 0 }}
          labelFormatter={(t) => new Date(Number(t)).toLocaleDateString('hu-HU')}
          formatter={(v, _n, item) => [`${fmtValue(ex, Number(v))}${(item?.payload as { pr?: boolean })?.pr ? ' · rekord' : ''}`, '']}
        />
        <Line dataKey="value" stroke={color} strokeWidth={2} isAnimationActive={false}
          dot={(p: { cx?: number; cy?: number; payload?: { pr: boolean }; index?: number }) => (
            <circle key={p.index} cx={p.cx} cy={p.cy} r={p.payload?.pr ? 5 : 3} fill={p.payload?.pr ? color : '#18181b'} stroke={color} strokeWidth={2} />
          )} />
      </LineChart>
    </ResponsiveContainer>
  )
}
