import { useRef, type ComponentPropsWithoutRef, type PointerEvent } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'
import { useFineMotion } from '../hooks/useMediaQuery'

type Props = Omit<ComponentPropsWithoutRef<typeof motion.button>, 'style'> & {
  /** Fraction of the cursor offset the button follows (0–1). */
  strength?: number
}

/**
 * Tactile magnetic button: drifts toward the cursor on fine pointers using
 * spring physics, springs back on leave. Inert on touch + reduced motion.
 */
export function MagneticButton({ strength = 0.28, onPointerMove, onPointerLeave, children, ...rest }: Props) {
  const enabled = useFineMotion()
  const ref = useRef<HTMLButtonElement>(null)
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const x = useSpring(mx, { stiffness: 260, damping: 18, mass: 0.6 })
  const y = useSpring(my, { stiffness: 260, damping: 18, mass: 0.6 })

  const handleMove = (e: PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(e)
    if (!enabled || e.pointerType !== 'mouse' || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    const dx = e.clientX - (r.left + r.width / 2)
    const dy = e.clientY - (r.top + r.height / 2)
    mx.set(Math.max(-14, Math.min(14, dx * strength)))
    my.set(Math.max(-10, Math.min(10, dy * strength)))
  }

  const handleLeave = (e: PointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(e)
    mx.set(0)
    my.set(0)
  }

  return (
    <motion.button
      ref={ref}
      {...rest}
      style={enabled ? { x, y } : undefined}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      whileTap={enabled ? { scale: 0.97 } : undefined}
    >
      {children}
    </motion.button>
  )
}
