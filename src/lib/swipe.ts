import { useEffect, useRef } from 'react'

/** Ennyit kell vízszintesen húzni (px, illetve a képernyő szélességének aránya, a nagyobb számít). */
const MIN_PX = 90
const MIN_RATIO = 0.28
/** A vízszintes elmozdulásnak ennyiszer nagyobbnak kell lennie a függőlegesnél. */
const STRAIGHT = 2.5
/** Ennél lassabb húzás nem lapozás (pl. nézelődés, szövegkijelölés, hosszan nyomás). */
const MAX_MS = 600
/** A képernyő széléről induló húzás a telefon „vissza” mozdulata. */
const EDGE_PX = 28

/** Olyan helyről indult-e az érintés, ahol az oldalra húzás mást jelent (görgethető sor, grafikon, beviteli mező, felugró ablak). */
function blocked(target: EventTarget | null): boolean {
  const focused = document.activeElement
  if (focused && /^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName)) return true
  for (let el = target instanceof Element ? target : null; el && el !== document.body; el = el.parentElement) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.classList.contains('recharts-wrapper')) return true
    const style = getComputedStyle(el)
    if (style.position === 'fixed') return true
    if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1) return true
  }
  // nyitott felugró ablak mögött sem lapozunk
  return Boolean(document.querySelector('.fixed.inset-0'))
}

/** Oldalra húzással a szomszédos fülre vált. Szándékosan szigorú, hogy görgetés közben ne váltson véletlenül. */
export function useSwipeTabs<T extends string>(ids: T[], value: T, onChange: (id: T) => void) {
  const latest = useRef({ ids, value, onChange })
  useEffect(() => { latest.current = { ids, value, onChange } })

  useEffect(() => {
    let from: { x: number; y: number; t: number } | null = null
    const onStart = (e: TouchEvent) => {
      const p = e.touches[0]
      from = e.touches.length === 1 && p.clientX > EDGE_PX && p.clientX < window.innerWidth - EDGE_PX && !blocked(e.target)
        ? { x: p.clientX, y: p.clientY, t: e.timeStamp } : null
    }
    const onMove = (e: TouchEvent) => {
      if (!from) return
      const dx = Math.abs(e.touches[0].clientX - from.x), dy = Math.abs(e.touches[0].clientY - from.y)
      // ha a mozdulat függőlegesen indul, görgetés: onnantól nem lehet belőle lapozás
      if (e.touches.length > 1 || (dy > 12 && dy > dx)) from = null
    }
    const onEnd = (e: TouchEvent) => {
      const s = from
      from = null
      if (!s || e.touches.length) return
      const p = e.changedTouches[0]
      const dx = p.clientX - s.x, dy = p.clientY - s.y
      if (e.timeStamp - s.t > MAX_MS || Math.abs(dx) < Math.max(MIN_PX, window.innerWidth * MIN_RATIO) || Math.abs(dx) < STRAIGHT * Math.abs(dy)) return
      const { ids, value, onChange } = latest.current
      const to = ids[ids.indexOf(value) + (dx < 0 ? 1 : -1)]
      if (!to) return
      onChange(to)
      window.scrollTo(0, 0)
    }
    const onCancel = () => { from = null }
    const opts = { passive: true }
    document.addEventListener('touchstart', onStart, opts)
    document.addEventListener('touchmove', onMove, opts)
    document.addEventListener('touchend', onEnd, opts)
    document.addEventListener('touchcancel', onCancel, opts)
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onCancel)
    }
  }, [])
}
