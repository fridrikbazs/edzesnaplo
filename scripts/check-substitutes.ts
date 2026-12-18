/**
 * A helyettesítő-ajánlás ellenőrzése az összes alapgyakorlatra (az SQL fájlokból olvasva).
 * Futtatás: npm run check:subs
 * Hibát jelez, ha egy gyakorlat egyik mozgásmintában sincs benne, vagy ha az első ajánlás
 * más izomcsoportra (mozgásminta-csoportra) megy, mint a kiinduló gyakorlat.
 */
import fs from 'node:fs'
import { mainPattern, PATTERNS, patternsOf, substitutes } from '../src/lib/patterns.ts'

type Ex = { id: string; name: string; category: string; equipment: string; muscle: string; tracking_type: string }
const rows = new Map<string, Ex>()
for (const f of ['schema.sql', '003_exercises.sql', '008_more_exercises.sql']) {
  const t = fs.readFileSync(new URL(`../supabase/${f}`, import.meta.url), 'utf8')
  const re = /\(\s*'((?:[^']|'')+)'\s*,(?:\s*'((?:[^']|'')*)'\s*,)?\s*'(\w+)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'(\w+)'\s*\)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(t))) {
    const [, raw, , category, equipment, muscle, tracking_type] = m
    if (!['weight_reps', 'reps', 'time', 'distance_time'].includes(tracking_type)) continue
    const name = raw.replace(/''/g, "'")
    rows.set(name, { id: name, name, category, equipment, muscle, tracking_type })
  }
}
const all = [...rows.values()]
const NO_PATTERN_OK = new Set(['Nyújtás / mobilitás', 'SMR hengerezés'])
const problems: string[] = []
for (const ex of all) {
  const mp = mainPattern(ex.name)
  if (!mp) {
    if (!NO_PATTERN_OK.has(ex.name)) problems.push(`Nincs mozgásmintában: ${ex.name}`)
    continue
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const best = substitutes(ex as any, all as any)[0]
  if (!best) { problems.push(`Nincs ajánlás: ${ex.name}`); continue }
  const bp = mainPattern(best.exercise.name)
  const shared = patternsOf(ex.name).some((p) => patternsOf(best.exercise.name).includes(p))
  if (!shared && (!bp || PATTERNS[bp].group !== PATTERNS[mp].group))
    problems.push(`${ex.name} → ${best.exercise.name}: nincs közös mozgásminta és más izomcsoport`)
}
console.log(`${all.length} gyakorlat ellenőrizve.`)
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log('Minden első ajánlás azonos mozgásmintájú vagy izomcsoportú.')
