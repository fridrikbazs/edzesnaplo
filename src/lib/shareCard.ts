/**
 * Megosztható edzéskártya képként (1080×1350, Instagram-arány): vásznon rajzolva,
 * majd a telefon megosztó menüjével küldhető tovább (vagy letölthető).
 */
import { describeSet, e1rm, fmtDuration, fmtKm, pace, volume, workSets } from './format'
import type { Exercise, Member, SessionFull, WorkoutSet } from './types'

const W = 1080
const H = 1350
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const ACCENT = '#22c55e'

function topSet(ex: Exercise, sets: WorkoutSet[]): WorkoutSet | undefined {
  const key = (s: WorkoutSet) =>
    ex.tracking_type === 'weight_reps' ? (e1rm(s.weight_kg, s.reps) ?? (Number(s.weight_kg) || 0))
    : ex.tracking_type === 'reps' ? (s.reps ?? 0)
    : ex.tracking_type === 'time' ? (s.duration_s ?? 0)
    : (Number(s.distance_m) || 0)
  return [...sets].sort((a, b) => key(b) - key(a))[0]
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1)
  return `${t}…`
}

export interface ShareInput {
  session: SessionFull
  member?: Member
  exerciseById: (id: string) => Exercise | undefined
  /** a fejléc alatti kiemelt számok, pl. [['52:10', 'idő'], ...] */
  stats: [string, string][]
}

export function drawShareCard({ session: s, member, exerciseById, stats }: ShareInput): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  const color = member?.color ?? ACCENT

  // háttér: fekete, a tag színéből halvány ragyogás a sarokban
  ctx.fillStyle = '#050505'
  ctx.fillRect(0, 0, W, H)
  const g = ctx.createRadialGradient(W, 0, 0, W, 0, 900)
  g.addColorStop(0, `${color}55`)
  g.addColorStop(1, 'transparent')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)

  const pad = 80
  ctx.textBaseline = 'alphabetic'
  // márka
  ctx.fillStyle = ACCENT
  ctx.font = `800 34px ${FONT}`
  ctx.fillText('SportSörKör', pad, 120)
  ctx.fillStyle = '#a1a1aa'
  ctx.font = `500 30px ${FONT}`
  const date = new Date(s.started_at).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })
  ctx.textAlign = 'right'
  ctx.fillText(date, W - pad, 120)
  ctx.textAlign = 'left'

  // ki és mit
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(pad + 14, 205, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e4e4e7'
  ctx.font = `600 40px ${FONT}`
  ctx.fillText(member?.name ?? '', pad + 44, 219)
  ctx.fillStyle = '#ffffff'
  ctx.font = `900 84px ${FONT}`
  ctx.fillText(fit(ctx, s.name, W - pad * 2), pad, 320)

  // kiemelt számok
  const boxW = (W - pad * 2 - 40) / 3
  stats.slice(0, 3).forEach(([v, l], i) => {
    const x = pad + i * (boxW + 20)
    ctx.fillStyle = 'rgba(255,255,255,0.06)'
    ctx.beginPath()
    ctx.roundRect(x, 380, boxW, 170, 28)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    let size = 56
    do ctx.font = `800 ${size}px ${FONT}`; while (ctx.measureText(v).width > boxW - 48 && (size -= 4) > 30)
    ctx.fillText(fit(ctx, v, boxW - 48), x + 28, 470)
    ctx.fillStyle = '#a1a1aa'
    ctx.font = `500 28px ${FONT}`
    ctx.fillText(l, x + 28, 520)
  })

  // gyakorlatok a legjobb sorozattal
  const rows = s.session_exercises
    .map((se) => ({ ex: exerciseById(se.exercise_id), sets: workSets(se.sets) }))
    .filter((r): r is { ex: Exercise; sets: WorkoutSet[] } => !!r.ex && r.sets.length > 0)
  const maxRows = 7
  let y = 640
  ctx.fillStyle = '#71717a'
  ctx.font = `600 26px ${FONT}`
  ctx.fillText('GYAKORLATOK · LEGJOBB SOROZAT', pad, y - 30)
  for (const r of rows.slice(0, maxRows)) {
    const top = topSet(r.ex, r.sets)
    ctx.fillStyle = '#f4f4f5'
    ctx.font = `600 38px ${FONT}`
    ctx.fillText(fit(ctx, r.ex.name, 560), pad, y + 40)
    ctx.textAlign = 'right'
    ctx.fillStyle = ACCENT
    ctx.font = `700 38px ${FONT}`
    ctx.fillText(top ? describeSet(r.ex, top).replace(/ @[\d.,]+$/, '') : '', W - pad - 90, y + 40)
    ctx.fillStyle = '#71717a'
    ctx.font = `500 30px ${FONT}`
    ctx.fillText(`${r.sets.length}×`, W - pad, y + 40)
    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fillRect(pad, y + 72, W - pad * 2, 2)
    y += 88
  }
  if (rows.length > maxRows) {
    ctx.fillStyle = '#71717a'
    ctx.font = `500 30px ${FONT}`
    ctx.fillText(`és még ${rows.length - maxRows} gyakorlat`, pad, y + 40)
  }

  // lábléc
  ctx.fillStyle = ACCENT
  ctx.fillRect(pad, H - 120, 80, 8)
  ctx.fillStyle = '#71717a'
  ctx.font = `500 28px ${FONT}`
  ctx.fillText('Edzés, aztán sör. 🍺', pad, H - 70)
  return c
}

/** A szokásos kiemelt számok egy edzéshez. */
export function shareStats(s: SessionFull, exerciseById: (id: string) => Exercise | undefined): [string, string][] {
  const all = s.session_exercises.flatMap((se) => se.sets)
  const vol = volume(all)
  const dist = s.session_exercises.filter((se) => exerciseById(se.exercise_id)?.tracking_type === 'distance_time')
    .flatMap((se) => workSets(se.sets)).reduce((a, x) => a + (Number(x.distance_m) || 0), 0)
  const dur = s.finished_at ? (Date.parse(s.finished_at) - Date.parse(s.started_at)) / 1000 : null
  const out: [string, string][] = [[fmtDuration(dur), 'időtartam']]
  if (vol > 0) out.push([`${(vol / 1000).toLocaleString('hu-HU', { maximumFractionDigits: 1 })} t`, 'megmozgatott súly'])
  if (dist > 0) {
    out.push([fmtKm(dist), 'táv'])
    const runS = s.session_exercises.filter((se) => exerciseById(se.exercise_id)?.tracking_type === 'distance_time')
      .flatMap((se) => workSets(se.sets)).reduce((a, x) => a + (x.duration_s ?? 0), 0)
    if (vol === 0 && runS > 0) out.push([pace(dist, runS), 'átlagtempó'])
    if (vol === 0 && s.avg_hr) out.push([`${s.avg_hr}`, 'átlagpulzus'])
  }
  if (out.length < 3) out.push([String(workSets(all).length), 'sorozat'])
  if (out.length < 3) out.push([String(s.session_exercises.length), 'gyakorlat'])
  return out
}

/** A vászonból PNG fájl (előre elkészítve, hogy a gombnyomásra azonnal mehessen a megosztás). */
export async function canvasFile(c: HTMLCanvasElement, name: string): Promise<File> {
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'))
  if (!blob) throw new Error('Nem sikerült a képet elkészíteni')
  return new File([blob], `${name.replace(/[^\p{L}\d]+/gu, '-').toLowerCase() || 'edzes'}.png`, { type: 'image/png' })
}

/** Megosztás a telefon menüjével; ha nem megy, letöltés. */
export async function shareFile(file: File, title: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return 'downloaded'
}
