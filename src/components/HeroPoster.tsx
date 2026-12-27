import { useRef, type PointerEvent } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'
import { glowEnabled } from './RaycastGlow'

const MAX_TILT = 2.5
const SPRING = { stiffness: 180, damping: 22, mass: 0.6 }
const DAY_POSTER = `${import.meta.env.BASE_URL}art/hero-poster-day.webp`

/**
 * Day edition: editorial RUN / PLAY poster in a Raycast luminous-glow frame.
 * (Night renders live RUN / PLAY typography over the black hole canvas instead,
 * so only the Day art is ever requested.)
 *
 * - Pointer-driven 3D micro-parallax (±2.5°) measured against the stationary
 *   outer wrapper, which also holds --mx/--my (inherited by the frame's glow
 *   edge) and paints the pointer-following outer ambient halo. Inert on touch
 *   and reduced motion.
 * - The 16:9 art is never cropped: on short desktop viewports the frame
 *   narrows (aspect preserved) so poster + caption + CTAs fit above the fold.
 */
export function HeroPoster({ alt }: { alt: string }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const rotateX = useSpring(rx, SPRING)
  const rotateY = useSpring(ry, SPRING)

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !glowEnabled()) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    ry.set((x / r.width - 0.5) * 2 * MAX_TILT)
    rx.set((0.5 - y / r.height) * 2 * MAX_TILT)
    const node = wrapRef.current
    if (node) {
      node.style.setProperty('--mx', `${x.toFixed(1)}px`)
      node.style.setProperty('--my', `${y.toFixed(1)}px`)
    }
  }

  const onLeave = () => {
    rx.set(0)
    ry.set(0)
  }

  return (
    <div
      ref={wrapRef}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="rc-halo mx-auto [perspective:1600px]"
      style={{ width: 'min(100%, max(36rem, calc((100svh - 236px) * 16 / 9)))' }}
    >
      <motion.div
        style={{ rotateX, rotateY }}
        className="rc-glow rc-glow-frame relative aspect-[16/9] w-full overflow-hidden rounded-[20px] bg-canvas shadow-[var(--card-shadow)] will-change-transform sm:rounded-[28px] dark:bg-black"
      >
        <img
          src={DAY_POSTER}
          alt={alt}
          width={1280}
          height={720}
          decoding="async"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-contain"
        />
        {/* Top-lit specular rim on the frame */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_0_0_1px_rgba(15,15,17,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_0_0_1px_rgba(255,255,255,0.08)]"
        />
      </motion.div>
    </div>
  )
}
