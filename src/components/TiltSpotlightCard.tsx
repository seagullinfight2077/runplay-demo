import { useRef, type PointerEvent, type ReactNode } from 'react'
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion'
import { useFineMotion } from '../hooks/useMediaQuery'

const MAX_TILT = 6
const SPRING = { stiffness: 260, damping: 24 }

/**
 * Aceternity-style 3D card: perspective tilt (±6°) on fine-pointer hover with a
 * cursor-tracking specular spotlight sheen, spring hover lift, and a prism
 * border shimmer. Renders a plain wrapper on touch / reduced-motion.
 */
export function TiltSpotlightCard({
  children,
  className = '',
  radius = 24,
}: {
  children: ReactNode
  className?: string
  radius?: number
}) {
  const enabled = useFineMotion()
  // Measure the stationary outer wrapper — never the tilting/lifting inner layer —
  // so the rect doesn't change under the cursor and the tilt can't feed back and jitter.
  const outerRef = useRef<HTMLDivElement>(null)
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const mx = useMotionValue(50)
  const my = useMotionValue(50)
  const glow = useMotionValue(0)
  const rotateX = useSpring(rx, SPRING)
  const rotateY = useSpring(ry, SPRING)
  const sheenX = useSpring(mx, { stiffness: 320, damping: 32 })
  const sheenY = useSpring(my, { stiffness: 320, damping: 32 })
  const opacity = useSpring(glow, { stiffness: 200, damping: 28 })
  const sheen = useMotionTemplate`radial-gradient(420px circle at ${sheenX}% ${sheenY}%, rgba(255, 255, 255, 0.65), rgba(0, 113, 227, 0.08) 38%, transparent 70%)`

  if (!enabled) return <div className={`h-full ${className}`}>{children}</div>

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !outerRef.current) return
    const r = outerRef.current.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width
    const py = (e.clientY - r.top) / r.height
    ry.set((px - 0.5) * 2 * MAX_TILT)
    rx.set((0.5 - py) * 2 * MAX_TILT)
    mx.set(px * 100)
    my.set(py * 100)
    glow.set(1)
  }

  const onLeave = () => {
    rx.set(0)
    ry.set(0)
    glow.set(0)
  }

  return (
    <div
      ref={outerRef}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`h-full [perspective:1100px] ${className}`}
    >
      <motion.div
        whileHover={{ y: -6 }}
        transition={{ type: 'spring', ...SPRING }}
        style={{ rotateX, rotateY, borderRadius: radius }}
        className="group relative h-full will-change-transform [transform-style:preserve-3d]"
      >
        {children}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
          style={{ background: sheen, opacity, borderRadius: radius }}
        />
        <span aria-hidden="true" className="shimmer-border z-20" style={{ borderRadius: radius }} />
      </motion.div>
    </div>
  )
}
