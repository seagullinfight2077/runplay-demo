import { useEffect } from 'react'

/**
 * Mobile Singularity finale — fallback for browsers WITHOUT CSS scroll-driven
 * animations (`animation-timeline: scroll()`).
 *
 * The supported path is pure CSS (`@keyframes bh-finale-frame` in index.css): over
 * the last 14% of normalized document scroll the fixed `.bh-stage` eases down by
 * 26svh with a feathered top edge. Here the same 86 → 100% segment is published as
 * `--bh-finale` (0 → 1) on <html> from a passive scroll listener, coalesced to one
 * write per animation frame — no React state, no renders. CSS applies it only on
 * phones, in Night, with motion allowed, and only while <html> carries
 * `.bh-finale-js` (set here solely when scroll timelines are unsupported, so the
 * two paths can never stack). Frame selection / lerp are untouched.
 */
const FINALE_START = 0.86
const PHONE = '(max-width: 767.98px)'

export function useFinaleScrollFallback(reduce: boolean) {
  useEffect(() => {
    if (reduce) return
    if (typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: scroll()')) return

    const root = document.documentElement
    const mq = window.matchMedia(PHONE)
    let raf = 0
    let last = ''
    let ro: ResizeObserver | null = null

    const write = () => {
      raf = 0
      const max = root.scrollHeight - window.innerHeight
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      const next = Math.max(0, (p - FINALE_START) / (1 - FINALE_START)).toFixed(4)
      if (next === last) return
      last = next
      root.style.setProperty('--bh-finale', next)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(write)
    }

    const start = () => {
      root.classList.add('bh-finale-js')
      last = ''
      write()
      window.addEventListener('scroll', schedule, { passive: true })
      window.addEventListener('resize', schedule)
      ro = new ResizeObserver(schedule)
      ro.observe(document.body)
    }
    const stop = () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      ro?.disconnect()
      ro = null
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      root.classList.remove('bh-finale-js')
      root.style.removeProperty('--bh-finale')
    }
    const onBreakpoint = () => {
      stop()
      if (mq.matches) start()
    }

    if (mq.matches) start()
    mq.addEventListener('change', onBreakpoint)
    return () => {
      mq.removeEventListener('change', onBreakpoint)
      stop()
    }
  }, [reduce])
}
