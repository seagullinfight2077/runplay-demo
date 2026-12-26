import { useEffect, useRef } from 'react'
import { useMediaQuery } from '../hooks/useMediaQuery'

/**
 * Hero backdrop: a cool-gray dot field that gently repels from the cursor and
 * refracts into a cobalt → indigo → cyan prism, layered over a soft, drifting
 * iridescent light mesh (pure CSS). Decorative only.
 *
 * Perf/safety: RAF runs only while the hero is on screen, the tab is visible,
 * and something is actually moving (it idles once dots settle). Reduced-motion
 * users get a single static frame. Subscribes to motion/pointer preference changes,
 * pauses the CSS mesh off-screen, and defers resize redraws until visible.
 */

const SPACING = 26
const RADIUS = 150
const PUSH = 16
const EASE = 0.14
const BASE = 'rgba(29, 29, 31, 0.10)'
const PRISM: [number, number, number][] = [
  [0, 113, 227], // #0071E3
  [99, 102, 241], // #6366F1
  [6, 182, 212], // #06B6D4
]

function prism(t: number): [number, number, number] {
  const x = Math.min(Math.max(t, 0), 1) * (PRISM.length - 1)
  const i = Math.min(Math.floor(x), PRISM.length - 2)
  const f = x - i
  const a = PRISM[i]
  const b = PRISM[i + 1]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
}

export function MagneticBackdrop() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Live media-query subscriptions: the effect re-arms when either preference changes.
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)')
  const fine = useMediaQuery('(hover: hover) and (pointer: fine)')

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!wrap || !canvas || !ctx) return

    const interactive = fine && !reduce

    let w = 0
    let h = 0
    let cols = 0
    let rows = 0
    let ox = new Float32Array(0)
    let oy = new Float32Array(0)
    let glow = new Float32Array(0)
    let raf = 0
    let onScreen = true
    let pointer: { x: number; y: number } | null = null

    const build = () => {
      const rect = wrap.getBoundingClientRect()
      w = Math.max(1, Math.round(rect.width))
      h = Math.max(1, Math.round(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cols = Math.ceil(w / SPACING) + 1
      rows = Math.ceil(h / SPACING) + 1
      const n = cols * rows
      ox = new Float32Array(n)
      oy = new Float32Array(n)
      glow = new Float32Array(n)
    }

    const padX = () => (w - (cols - 1) * SPACING) / 2

    /** One physics + paint step. Returns true while anything is still moving. */
    const step = (): boolean => {
      ctx.clearRect(0, 0, w, h)
      const px0 = padX()
      let moving = false
      const lit: number[] = []

      ctx.fillStyle = BASE
      ctx.beginPath()
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c
          const bx = px0 + c * SPACING
          const by = r * SPACING + SPACING / 2
          let tx = 0
          let ty = 0
          let tg = 0
          if (pointer) {
            const dx = bx - pointer.x
            const dy = by - pointer.y
            const d2 = dx * dx + dy * dy
            if (d2 < RADIUS * RADIUS) {
              const d = Math.sqrt(d2) || 1
              const f = 1 - d / RADIUS
              const force = f * f * PUSH
              tx = (dx / d) * force
              ty = (dy / d) * force
              tg = f
            }
          }
          ox[i] += (tx - ox[i]) * EASE
          oy[i] += (ty - oy[i]) * EASE
          glow[i] += (tg - glow[i]) * EASE
          if (Math.abs(tx - ox[i]) > 0.05 || Math.abs(ty - oy[i]) > 0.05 || Math.abs(tg - glow[i]) > 0.005) {
            moving = true
          }
          if (glow[i] > 0.02) {
            lit.push(i)
          } else {
            const x = bx + ox[i]
            const y = by + oy[i]
            ctx.moveTo(x + 1.1, y)
            ctx.arc(x, y, 1.1, 0, Math.PI * 2)
          }
        }
      }
      ctx.fill()

      // Illuminated dots: prism hue sweeps diagonally across the field
      for (const i of lit) {
        const r = Math.floor(i / cols)
        const c = i % cols
        const x = px0 + c * SPACING + ox[i]
        const y = r * SPACING + SPACING / 2 + oy[i]
        const g = glow[i]
        const [cr, cg, cb] = prism((x / w) * 0.7 + (y / h) * 0.3)
        ctx.fillStyle = `rgba(${cr | 0}, ${cg | 0}, ${cb | 0}, ${0.1 + g * 0.75})`
        ctx.beginPath()
        ctx.arc(x, y, 1.1 + g * 1.3, 0, Math.PI * 2)
        ctx.fill()
      }
      return moving
    }

    /** Pause the CSS light mesh whenever it can't be seen (or motion is reduced). */
    const syncMesh = () => {
      wrap.dataset.paused = String(reduce || !onScreen || document.hidden)
    }

    const loop = () => {
      raf = 0
      if (!onScreen || document.hidden) return
      if (step()) raf = requestAnimationFrame(loop)
    }
    const kick = () => {
      if (!raf && interactive && onScreen && !document.hidden) raf = requestAnimationFrame(loop)
    }

    build()
    step()
    syncMesh()

    // Resize redraws are deferred while the hero is off-screen and flushed on re-entry.
    let dirty = false
    const ro = new ResizeObserver(() => {
      if (!onScreen) {
        dirty = true
        return
      }
      build()
      step()
    })
    ro.observe(wrap)

    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      syncMesh()
      if (onScreen) {
        if (dirty) {
          dirty = false
          build()
          step()
        }
        kick()
      } else {
        cancelAnimationFrame(raf)
        raf = 0
      }
    })
    io.observe(wrap)

    const onVisibility = () => {
      syncMesh()
      if (document.hidden) {
        cancelAnimationFrame(raf)
        raf = 0
      } else kick()
    }
    document.addEventListener('visibilitychange', onVisibility)

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !onScreen) return
      const rect = wrap.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      pointer = x >= -RADIUS && y >= -RADIUS && x <= rect.width + RADIUS && y <= rect.height + RADIUS ? { x, y } : null
      kick()
    }
    const onLeave = () => {
      pointer = null
      kick()
    }
    if (interactive) {
      window.addEventListener('pointermove', onMove, { passive: true })
      document.documentElement.addEventListener('pointerleave', onLeave)
    }

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [reduce, fine])

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="hero-backdrop pointer-events-none absolute inset-x-0 top-0 h-[760px] overflow-hidden md:h-[820px]"
    >
      {/* Stripe-style soft iridescent light mesh */}
      <div className="mesh-blob mesh-blob-a" />
      <div className="mesh-blob mesh-blob-b" />
      <div className="mesh-blob mesh-blob-c" />
      <canvas ref={canvasRef} className="absolute inset-0 block" />
    </div>
  )
}
