/**
 * Mért futás beolvasása fájlból: GPX (Strava, Komoot, a legtöbb app), TCX (Garmin, Polar, Samsung export),
 * FIT (Garmin, Coros, Wahoo, a Strava „eredeti fájl” exportja). Kiszedi a kezdést, távot, mozgásidőt,
 * pulzust, lépésszámot és a szintemelkedést; minden a telefonon történik, a fájl nem megy fel sehova.
 */

export interface ImportedRun {
  startedAt: Date
  distanceM: number
  /** mozgásidő másodpercben (a megállások nélkül, ha a fájlból kiderül) */
  durationS: number
  avgHr: number | null
  maxHr: number | null
  steps: number | null
  elevationM: number | null
  /** sportág a fájl szerint (running, cycling, walking…), ha van */
  sport: string | null
  /** fájl formátum */
  format: 'gpx' | 'tcx' | 'fit'
  /** ugyanaz a futás kétszer ne kerüljön be: kezdés + táv alapján */
  externalId: string
}

const round = (n: number | null) => (n == null || !Number.isFinite(n) ? null : Math.round(n))

function finish(r: Omit<ImportedRun, 'externalId'>): ImportedRun {
  if (!(r.distanceM > 0) || !(r.durationS > 0) || Number.isNaN(r.startedAt.getTime())) throw new Error('A fájlban nincs használható táv vagy idő.')
  return {
    ...r,
    avgHr: round(r.avgHr), maxHr: round(r.maxHr), steps: round(r.steps), elevationM: round(r.elevationM),
    distanceM: Math.round(r.distanceM), durationS: Math.round(r.durationS),
    externalId: `file:${Math.floor(r.startedAt.getTime() / 60000)}:${Math.round(r.distanceM / 100)}`,
  }
}

function haversine(a: [number, number], b: [number, number]) {
  const R = 6371000
  const toRad = (x: number) => (x * Math.PI) / 180
  const dLat = toRad(b[0] - a[0])
  const dLon = toRad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

interface Pt { t: number | null; lat: number | null; lon: number | null; ele: number | null; hr: number | null; cad: number | null; dist: number | null }

/** Pontsorból összesítés: táv, mozgásidő (álló szakaszok nélkül), pulzus, lépés, emelkedés. */
function fromPoints(pts: Pt[], sport: string | null): Omit<ImportedRun, 'externalId' | 'format'> {
  const timed = pts.filter((p) => p.t != null)
  if (timed.length < 2) throw new Error('A fájlban nincsenek időbélyeges pontok.')
  let dist = 0
  let moving = 0
  let asc = 0
  let lastEle: number | null = null
  let hrSum = 0
  let hrT = 0
  let maxHr: number | null = null
  let stepSum = 0
  let cadT = 0
  for (let i = 1; i < timed.length; i++) {
    const a = timed[i - 1]
    const b = timed[i]
    const dt = (b.t! - a.t!) / 1000
    if (dt <= 0) continue
    let dd = 0
    if (a.dist != null && b.dist != null) dd = Math.max(0, b.dist - a.dist)
    else if (a.lat != null && a.lon != null && b.lat != null && b.lon != null) dd = haversine([a.lat, a.lon], [b.lat, b.lon])
    dist += dd
    // megállás: hosszú szünet vagy szinte helyben állás (0,5 m/s alatt)
    const isMoving = dt <= 60 && dd / dt > 0.5
    if (isMoving) moving += dt
    if (b.hr) { hrSum += b.hr * dt; hrT += dt; maxHr = Math.max(maxHr ?? 0, b.hr) }
    if (b.cad && isMoving) { stepSum += b.cad * (sport === 'cycling' ? 1 : 2) * (dt / 60); cadT += dt }
    if (b.ele != null) {
      // kis zajt (GPS magasság) kiszűrjük: csak 2 m feletti változást számolunk
      if (lastEle == null) lastEle = b.ele
      else if (Math.abs(b.ele - lastEle) >= 2) { if (b.ele > lastEle) asc += b.ele - lastEle; lastEle = b.ele }
    } else if (a.ele != null && lastEle == null) lastEle = a.ele
  }
  const elapsed = (timed[timed.length - 1].t! - timed[0].t!) / 1000
  return {
    startedAt: new Date(timed[0].t!),
    distanceM: dist,
    durationS: moving > elapsed * 0.5 ? moving : elapsed,
    avgHr: hrT ? hrSum / hrT : null,
    maxHr,
    steps: cadT > elapsed * 0.3 && sport !== 'cycling' ? stepSum : null,
    elevationM: pts.some((p) => p.ele != null) ? asc : null,
    sport,
  }
}

const num = (s: string | null | undefined) => (s == null || s.trim() === '' ? null : Number(s))
/** névtértől független gyerekelem-keresés (gpxtpx:hr, ns3:hr, hr…) */
function child(el: Element, local: string): Element | null {
  const all = el.getElementsByTagName('*')
  for (let i = 0; i < all.length; i++) if (all[i].localName === local) return all[i]
  return null
}
function childText(el: Element, local: string) { return child(el, local)?.textContent ?? null }
function sportOf(s: string | null): string | null {
  if (!s) return null
  const x = s.toLowerCase()
  if (/run|futás|9/.test(x)) return 'running'
  if (/bik|cycl|ride|kerékp|1\b/.test(x)) return 'cycling'
  if (/walk|hik|séta|túra/.test(x)) return 'walking'
  return x
}

export function parseGpx(xml: string): ImportedRun {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Hibás GPX fájl.')
  const trk = doc.getElementsByTagName('trk')[0]
  const sport = sportOf(trk ? childText(trk, 'type') : null) ?? 'running'
  const pts: Pt[] = []
  const tps = doc.getElementsByTagName('trkpt')
  for (let i = 0; i < tps.length; i++) {
    const p = tps[i]
    pts.push({
      t: childText(p, 'time') ? Date.parse(childText(p, 'time')!) : null,
      lat: num(p.getAttribute('lat')), lon: num(p.getAttribute('lon')), ele: num(childText(p, 'ele')),
      hr: num(childText(p, 'hr')), cad: num(childText(p, 'cad')), dist: null,
    })
  }
  return finish({ ...fromPoints(pts, sport), format: 'gpx' })
}

export function parseTcx(xml: string): ImportedRun {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Hibás TCX fájl.')
  const act = doc.getElementsByTagName('Activity')[0]
  const sport = sportOf(act?.getAttribute('Sport') ?? null) ?? 'running'
  const pts: Pt[] = []
  const tps = doc.getElementsByTagName('Trackpoint')
  for (let i = 0; i < tps.length; i++) {
    const p = tps[i]
    const hrEl = child(p, 'HeartRateBpm')
    pts.push({
      t: childText(p, 'Time') ? Date.parse(childText(p, 'Time')!) : null,
      lat: num(childText(p, 'LatitudeDegrees')), lon: num(childText(p, 'LongitudeDegrees')),
      ele: num(childText(p, 'AltitudeMeters')), hr: hrEl ? num(childText(hrEl, 'Value')) : null,
      cad: num(childText(p, 'RunCadence')) ?? num(childText(p, 'Cadence')), dist: num(childText(p, 'DistanceMeters')),
    })
  }
  const laps = Array.from(doc.getElementsByTagName('Lap'))
  // a körök összesítője pontosabb (az óra számolta), ha megvan
  const lapDist = laps.reduce((a, l) => a + (num(Array.from(l.children).find((c) => c.localName === 'DistanceMeters')?.textContent) ?? 0), 0)
  const lapTime = laps.reduce((a, l) => a + (num(childText(l, 'TotalTimeSeconds')) ?? 0), 0)
  if (pts.filter((p) => p.t != null).length >= 2) {
    const r = fromPoints(pts, sport)
    if (lapDist > 0) r.distanceM = lapDist
    if (lapTime > 0) r.durationS = lapTime
    return finish({ ...r, format: 'tcx' })
  }
  if (!laps.length) throw new Error('A TCX fájlban nincs kör vagy pont.')
  const hrs = laps.map((l) => num(child(l, 'AverageHeartRateBpm') ? childText(child(l, 'AverageHeartRateBpm')!, 'Value') : null))
  const maxs = laps.map((l) => num(child(l, 'MaximumHeartRateBpm') ? childText(child(l, 'MaximumHeartRateBpm')!, 'Value') : null))
  return finish({
    startedAt: new Date(laps[0].getAttribute('StartTime') ?? childText(act, 'Id') ?? ''),
    distanceM: lapDist, durationS: lapTime,
    avgHr: hrs.some((x) => x) ? hrs.reduce<number>((a, x, i) => a + (x ?? 0) * (num(childText(laps[i], 'TotalTimeSeconds')) ?? 0), 0) / lapTime : null,
    maxHr: maxs.some((x) => x) ? Math.max(...maxs.map((x) => x ?? 0)) : null,
    steps: null, elevationM: null, sport, format: 'tcx',
  })
}

// ───────────── FIT (bináris) ─────────────
const FIT_EPOCH = Date.UTC(1989, 11, 31) // FIT időbélyeg 0 pontja
const BASE_SIZE: Record<number, number> = { 0x00: 1, 0x01: 1, 0x02: 1, 0x83: 2, 0x84: 2, 0x85: 4, 0x86: 4, 0x07: 1, 0x88: 4, 0x89: 8, 0x0a: 1, 0x8b: 2, 0x8c: 4, 0x0d: 1, 0x8e: 8, 0x8f: 8, 0x90: 8 }
interface FieldDef { num: number; size: number; base: number }
interface Def { global: number; little: boolean; fields: FieldDef[]; devSize: number }

function readField(v: DataView, off: number, f: FieldDef, little: boolean): number | null {
  const size = BASE_SIZE[f.base] ?? f.size
  if (f.size < size || size > 4) return null // tömböt / 64 bitet nem kell olvasnunk
  let x: number
  switch (f.base) {
    case 0x00: case 0x02: case 0x0a: case 0x0d: x = v.getUint8(off); return x === 0xff ? null : x
    case 0x01: x = v.getInt8(off); return x === 0x7f ? null : x
    case 0x83: x = v.getInt16(off, little); return x === 0x7fff ? null : x
    case 0x84: x = v.getUint16(off, little); return x === 0xffff ? null : x
    case 0x8b: x = v.getUint16(off, little); return x === 0 ? null : x
    case 0x85: x = v.getInt32(off, little); return x === 0x7fffffff ? null : x
    case 0x86: x = v.getUint32(off, little); return x === 0xffffffff ? null : x
    case 0x8c: x = v.getUint32(off, little); return x === 0 ? null : x
    case 0x88: x = v.getFloat32(off, little); return Number.isFinite(x) ? x : null
    default: return null
  }
}

export function parseFit(buf: ArrayBuffer): ImportedRun {
  const v = new DataView(buf)
  const hdr = v.getUint8(0)
  if (hdr < 12 || String.fromCharCode(v.getUint8(8), v.getUint8(9), v.getUint8(10), v.getUint8(11)) !== '.FIT') throw new Error('Ez nem FIT fájl.')
  const end = Math.min(buf.byteLength, hdr + v.getUint32(4, true))
  const defs = new Map<number, Def>()
  const sessions: Record<number, number | null>[] = []
  const records: Pt[] = []
  let sport: string | null = null
  let lastTs = 0
  let off = hdr
  while (off < end) {
    const h = v.getUint8(off++)
    if (h & 0x80) {
      // tömörített időbélyeg fejléc
      const local = (h >> 5) & 0x03
      const def = defs.get(local)
      if (!def) throw new Error('Hibás FIT fájl (ismeretlen üzenet).')
      const tsOff = h & 0x1f
      lastTs = (lastTs & ~0x1f) + tsOff + (tsOff < (lastTs & 0x1f) ? 0x20 : 0)
      const rec = readData(v, off, def)
      rec[253] = lastTs
      handle(def.global, rec)
      off += def.fields.reduce((a, f) => a + f.size, 0) + def.devSize
      continue
    }
    const local = h & 0x0f
    if (h & 0x40) {
      // definíció
      const little = v.getUint8(off + 1) === 0
      const global = v.getUint16(off + 2, little)
      const n = v.getUint8(off + 4)
      const fields: FieldDef[] = []
      for (let i = 0; i < n; i++) fields.push({ num: v.getUint8(off + 5 + i * 3), size: v.getUint8(off + 6 + i * 3), base: v.getUint8(off + 7 + i * 3) })
      off += 5 + n * 3
      let devSize = 0
      if (h & 0x20) {
        const dn = v.getUint8(off++)
        for (let i = 0; i < dn; i++) devSize += v.getUint8(off + i * 3 + 1)
        off += dn * 3
      }
      defs.set(local, { global, little, fields, devSize })
    } else {
      const def = defs.get(local)
      if (!def) throw new Error('Hibás FIT fájl (hiányzó definíció).')
      const rec = readData(v, off, def)
      if (rec[253] != null) lastTs = rec[253]!
      handle(def.global, rec)
      off += def.fields.reduce((a, f) => a + f.size, 0) + def.devSize
    }
  }

  function readData(view: DataView, at: number, def: Def) {
    const rec: Record<number, number | null> = {}
    let p = at
    for (const f of def.fields) { rec[f.num] = readField(view, p, f, def.little); p += f.size }
    return rec
  }
  function handle(global: number, rec: Record<number, number | null>) {
    if (global === 18) sessions.push(rec)
    else if (global === 20) {
      records.push({
        t: rec[253] != null ? FIT_EPOCH + rec[253]! * 1000 : null,
        lat: rec[0] != null ? rec[0]! * (180 / 2 ** 31) : null, lon: rec[1] != null ? rec[1]! * (180 / 2 ** 31) : null,
        ele: rec[78] != null ? rec[78]! / 5 - 500 : rec[2] != null ? rec[2]! / 5 - 500 : null,
        hr: rec[3] ?? null, cad: rec[4] ?? null, dist: rec[5] != null ? rec[5]! / 100 : null,
      })
    } else if (global === 12 && rec[0] != null && sport == null) sport = FIT_SPORT[rec[0]!] ?? null
  }

  const s = sessions[0]
  if (s && s[9] != null && (s[8] != null || s[7] != null)) {
    const sp = s[5] != null ? FIT_SPORT[s[5]] ?? null : sport
    const cyc = s[10]
    const cad = s[18]
    const timer = (s[8] ?? s[7])! / 1000
    return finish({
      startedAt: new Date(FIT_EPOCH + (s[2] ?? s[253] ?? 0) * 1000),
      distanceM: s[9]! / 100,
      durationS: timer,
      avgHr: s[16] ?? null, maxHr: s[17] ?? null,
      // futásnál a „cycles” egy lépéspár (stride), tehát a lépés kétszerese
      steps: sp === 'cycling' ? null : cyc ? cyc * 2 : cad ? cad * 2 * (timer / 60) : null,
      elevationM: s[22] ?? null,
      sport: sp, format: 'fit',
    })
  }
  return finish({ ...fromPoints(records, sport), format: 'fit' })
}

const FIT_SPORT: Record<number, string> = { 1: 'running', 2: 'cycling', 11: 'walking', 17: 'hiking', 5: 'swimming' }

/** Fájl beolvasása a kiterjesztés / tartalom alapján. */
export async function parseActivityFile(file: Blob & { name?: string }): Promise<ImportedRun> {
  const name = (file.name ?? '').toLowerCase()
  const buf = await file.arrayBuffer()
  const head = new Uint8Array(buf.slice(0, 12))
  const isFit = name.endsWith('.fit') || (head.length >= 12 && String.fromCharCode(head[8], head[9], head[10], head[11]) === '.FIT')
  if (isFit) return parseFit(buf)
  const text = new TextDecoder().decode(buf)
  if (name.endsWith('.tcx') || /<TrainingCenterDatabase/i.test(text)) return parseTcx(text)
  if (name.endsWith('.gpx') || /<gpx[\s>]/i.test(text)) return parseGpx(text)
  throw new Error('Ismeretlen fájl. GPX, TCX vagy FIT fájlt válassz.')
}

export const SPORT_LABEL: Record<string, string> = { running: 'futás', cycling: 'kerékpár', walking: 'séta', hiking: 'túra', swimming: 'úszás' }
