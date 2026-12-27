import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'
import { useTheme } from '../theme'
import { glowEnabled } from './RaycastGlow'

const MAX_TILT = 2.5
const SPRING = { stiffness: 180, damping: 22, mass: 0.6 }
type Art = 'day' | 'night'
const ARTS: Art[] = ['day', 'night']
const poster = (t: Art) => `${import.meta.env.BASE_URL}art/hero-poster-${t}.webp`

/** Run `fn` once the page has fully loaded and the main thread is idle. */
function afterLoadIdle(fn: () => void): () => void {
  let idleId: number | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const schedule = () => {
    if ('requestIdleCallback' in window) idleId = window.requestIdleCallback(fn, { timeout: 2500 })
    else timer = setTimeout(fn, 800)
  }
  if (document.readyState === 'complete') schedule()
  else window.addEventListener('load', schedule, { once: true })
  return () => {
    window.removeEventListener('load', schedule)
    if (idleId !== undefined) window.cancelIdleCallback(idleId)
    if (timer !== undefined) clearTimeout(timer)
  }
}

/**
 * Editorial RUN / PLAY poster in a Raycast luminous-glow frame.
 *
 * - Only the active theme's art loads up front; the other poster is mounted
 *   after page load + idle (or immediately on the first theme switch).
 * - Smooth cross-fade on theme switch: the outgoing art stays visible until the
 *   incoming art has loaded, then the two fade over each other.
 * - Pointer-driven 3D micro-parallax (±2.5°) measured against the stationary
 *   outer wrapper, which also holds --mx/--my (inherited by the frame's glow
 *   edge) and paints the pointer-following outer ambient halo. Inert on touch
 *   and reduced motion.
 * - The 16:9 art is never cropped: on short desktop viewports the frame
 *   narrows (aspect preserved) so poster + caption + CTAs fit above the fold.
 */
export function HeroPoster({ alt }: { alt: Record<Art, string> }) {
  const { theme } = useTheme()
  const active: Art = theme === 'dark' ? 'night' : 'day'
  const [mounted, setMounted] = useState<Record<Art, boolean>>(() => ({ day: active === 'day', night: active === 'night' }))
  // The initial art is treated as ready so first paint is unchanged (no fade-in delay).
  const [loaded, setLoaded] = useState<Record<Art, boolean>>(() => ({ day: active === 'day', night: active === 'night' }))
  const wrapRef = useRef<HTMLDivElement>(null)
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const rotateX = useSpring(rx, SPRING)
  const rotateY = useSpring(ry, SPRING)

  // Preload the inactive art once the page is idle, so later switches cross-fade instantly.
  useEffect(() => afterLoadIdle(() => setMounted({ day: true, night: true })), [])

  const markLoaded = (t: Art) => setLoaded(l => (l[t] ? l : { ...l, [t]: true }))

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
        {ARTS.map(t => {
          if (!mounted[t] && t !== active) return null
          const isActive = t === active
          // Outgoing art holds until the incoming art is ready, then both fade.
          const visible = isActive ? loaded[t] : !loaded[active]
          return (
            <img
              key={t}
              ref={el => {
                if (el?.complete && el.naturalWidth > 0) markLoaded(t)
              }}
              src={poster(t)}
              alt={isActive ? alt[t] : ''}
              aria-hidden={!isActive || undefined}
              width={1280}
              height={720}
              decoding="async"
              fetchPriority={isActive ? 'high' : 'low'}
              onLoad={() => markLoaded(t)}
              className={`poster-layer absolute inset-0 h-full w-full object-contain ${visible ? 'opacity-100' : 'opacity-0'}`}
            />
          )
        })}
        {/* Top-lit specular rim on the frame */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_0_0_1px_rgba(15,15,17,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_0_0_1px_rgba(255,255,255,0.08)]"
        />
      </motion.div>
    </div>
  )
}
