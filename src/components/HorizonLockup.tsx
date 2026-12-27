import { useEffect } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useLang, tx, ui } from '../i18n'
import { rsReadoutRef } from '../bhReadout'

/**
 * Night hero lockup: an architectural split-frame that FLANKS the black hole,
 * never covering it. RUN anchors the upper-left quadrant (above the disk), PLAY
 * the lower-right (below it); mono micro-coordinates sit in the opposite corners.
 * Pure bone-white solid display type — no chrome, bevel or extrusion.
 *
 * Decorative only (the section's sr-only <h1> carries the accessible title).
 * The descent choreography spans exactly 0 → 12% of normalized document scroll:
 * the hero is pinned (sticky) for that stretch — its glide track is sized so the
 * pin ends precisely at 12% — while RUN drifts up-left and PLAY up-right, both
 * dissolving. PLAY never moves down, so it can't reach the CTA bar beneath it.
 * Scroll-linked motion values only — no React renders per frame. Static (and
 * unpinned) under reduced motion.
 */
const GLIDE_END = 0.12

export function HorizonLockup({ count }: { count: number }) {
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)')
  return reduce ? <Frame count={count} /> : <GlidingFrame count={count} />
}

/** smoothstep easing between two progress marks */
const ease = (a: number, b: number) => (v: number) => {
  const x = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

function GlidingFrame({ count }: { count: number }) {
  // Size the hero's sticky glide track: D = 12% of the total scroll range
  // including D itself → D = 0.12·rest / 0.88. Re-solved on resize / content growth.
  useEffect(() => {
    const root = document.documentElement
    let glide = 0
    const measure = () => {
      const rest = root.scrollHeight - window.innerHeight - glide
      const next = Math.max(0, Math.round((GLIDE_END * rest) / (1 - GLIDE_END)))
      if (Math.abs(next - glide) < 1) return
      glide = next
      root.style.setProperty('--bh-glide', `${glide}px`)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
      root.style.removeProperty('--bh-glide')
    }
  }, [])

  // Normalized document progress → choreography progress (0 at top, 1 at 12%).
  const { scrollYProgress } = useScroll()
  const t = useTransform(scrollYProgress, v => Math.min(1, Math.max(0, v / GLIDE_END)))
  const runX = useTransform(t, [0, 1], ['0%', '-20%'])
  const runY = useTransform(t, [0, 1], ['0%', '-36%'])
  const playX = useTransform(t, [0, 1], ['0%', '16%'])
  const playY = useTransform(t, [0, 1], ['0%', '-38%'])
  const fade = ease(0.08, 1)
  const opacity = useTransform(t, v => 1 - fade(v))
  const coordFade = ease(0, 0.45)
  const coordOpacity = useTransform(t, v => 1 - coordFade(v))

  return <Frame count={count} motionStyle={{ runY, runX, playY, playX, opacity, coordOpacity }} />
}

interface MotionStyle {
  runY: MotionValue<string>
  runX: MotionValue<string>
  playY: MotionValue<string>
  playX: MotionValue<string>
  opacity: MotionValue<number>
  coordOpacity: MotionValue<number>
}

function Frame({ count, motionStyle: m }: { count: number; motionStyle?: MotionStyle }) {
  const { lang } = useLang()
  const h = ui.horizon
  return (
    <div aria-hidden="true" className="bh-frame">
      <motion.span className="bh-word bh-word-run" style={m && { y: m.runY, x: m.runX, opacity: m.opacity }}>
        RUN
      </motion.span>
      <motion.span className="bh-coord bh-coord-tr" style={m && { opacity: m.coordOpacity }}>
        <span className="bh-coord-d">{tx(h.eventHorizon, lang)}</span>
        <span>
          {count} {tx(h.liveSignals, lang)}
        </span>
      </motion.span>
      <motion.span className="bh-coord bh-coord-bl" style={m && { opacity: m.coordOpacity }}>
        <span className="bh-coord-d">
          {tx(h.accretion, lang)} · 0.12<span className="bh-unit">c</span>
        </span>
        <span>
          <span className="bh-rs">
            <span ref={rsReadoutRef} /> RS
          </span>
          <span className="bh-coord-d"> · {tx(h.descent, lang)}</span>
        </span>
      </motion.span>
      <motion.span className="bh-word bh-word-play" style={m && { y: m.playY, x: m.playX, opacity: m.opacity }}>
        PLAY
      </motion.span>
    </div>
  )
}
