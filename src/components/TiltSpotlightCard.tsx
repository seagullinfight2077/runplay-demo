import { useRef, type PointerEvent, type ReactNode } from 'react'
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion'
import { useFineMotion } from '../hooks/useMediaQuery'
import { useTheme } from '../theme'

const MAX_TILT = 3
const SPRING = { stiffness: 260, damping: 24 }

/**
 * Aceternity-style 3D card: perspective tilt (±3°) on fine-pointer hover with a
 * cursor-tracking specular spotlight sheen, a Raycast luminous border glow and a spring hover lift. Renders a plain wrapper on touch / reduced-motion.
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
  // Theme-specific hover lift: Day −3px / Night −2px (matches --card-lift).
  const lift = useTheme().theme === 'dark' ? -2 : -3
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
  const sheen = useMotionTemplate`radial-gradient(420px circle at ${sheenX}% ${sheenY}%, var(--tilt-sheen-a), var(--tilt-sheen-b) 38%, transparent 70%)`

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
    // Raycast luminous edge: pixel coords from the stationary wrapper, written straight
    // to it (zero re-renders); the vars inherit into the tilting glow layer.
    outerRef.current.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(1)}px`)
    outerRef.current.style.setProperty('--my', `${(e.clientY - r.top).toFixed(1)}px`)
  }

  const onLeave = () => {
    rx.set(0)
    ry.set(0)
    glow.set(0)
  }

  return (
    // Hover is detected on the stationary wrapper and propagated to the lifting
    // layer via variants, so the lift never shrinks the hit area.
    <motion.div
      ref={outerRef}
      initial="rest"
      animate="rest"
      whileHover="hover"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`rc-host h-full [perspective:1100px] ${className}`}
    >
      {/* Flat (no preserve-3d): children render into this layer's plane, so the
          z-indexed glow pseudo-elements stack predictably in every engine
          (WebKit can depth-sort or drop pseudo-elements inside preserve-3d). */}
      <motion.div
        variants={{ rest: { y: 0 }, hover: { y: lift } }}
        transition={{ type: 'spring', ...SPRING }}
        style={{ rotateX, rotateY, borderRadius: radius }}
        className="rc-glow group relative h-full will-change-transform"
      >
        {children}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
          style={{ background: sheen, opacity, borderRadius: radius }}
        />
      </motion.div>
    </motion.div>
  )
}
