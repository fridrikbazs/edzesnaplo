/**
 * Szuperszett / kör: egymás után következő gyakorlatok csoportja (azonos superset_group).
 * Két gyakorlat = szuperszett, három vagy több = kör. Pihenő csak a kör utolsó gyakorlata után jár.
 * A csoport-azonosítók mindig 1..n, sorrendben; az egyedül maradt gyakorlat csoportja null.
 */
export type G = number | null | undefined

/** Össze van-e kapcsolva az i. és az i+1. elem. */
export const linked = (g: G[], i: number) => g[i] != null && g[i] === g[i + 1]

/** Kapcsolatokból újraszámolja a csoportokat (folytonos blokkok, 1..n, egyedülálló = null). */
export function fromLinks(links: boolean[], n: number): (number | null)[] {
  const out: (number | null)[] = Array(n).fill(null)
  let id = 0
  for (let i = 0; i < n; i++) {
    const startsBlock = links[i] && !(i > 0 && links[i - 1])
    if (startsBlock) id++
    if (links[i] || (i > 0 && links[i - 1])) out[i] = id
  }
  return out
}

/** Rendbe teszi a csoportokat (pl. áthelyezés vagy törlés után). */
export const normalize = (g: G[]) => fromLinks(g.map((_, i) => linked(g, i)), g.length)

/** Az i. és i+1. elem összekapcsolása vagy szétválasztása. */
export function toggleLink(g: G[], i: number): (number | null)[] {
  const links = g.map((_, k) => linked(g, k))
  links[i] = !links[i]
  return fromLinks(links, g.length)
}

/** Blokkok a megjelenítéshez: [kezdő index, hossz]. */
export function blocks(g: G[]): { start: number; len: number }[] {
  const out: { start: number; len: number }[] = []
  for (let i = 0; i < g.length; i++) {
    if (i > 0 && linked(g, i - 1)) out[out.length - 1].len++
    else out.push({ start: i, len: 1 })
  }
  return out
}

export const blockLabel = (len: number) => (len === 2 ? 'Szuperszett' : 'Kör')
