import { useCallback, type CSSProperties, type ElementType, type PointerEvent, type ReactNode, type RefObject } from 'react'

/**
 * Raycast-grade luminous border glow.
 *
 * usePointerGlow() writes --mx / --my straight onto a DOM node on pointermove —
 * zero React re-renders per frame. Coordinates are measured against the element
 * that receives the event (attach it to a stationary wrapper); the vars inherit
 * into tilting / lifting inner layers, which can never feed back into the
 * measurement. Pair with the `.rc-glow`
 * class (src/index.css), whose ::before is a 1px masked luminous edge and
 * ::after an inner specular sheen + ambient halo.
 *
 * Only active on hover-capable fine pointers with motion allowed; otherwise the
 * vars stay at their off-screen default and the glow is never painted.
 */

let fineMql: MediaQueryList | null = null
let reduceMql: MediaQueryList | null = null

export function glowEnabled(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  fineMql ??= window.matchMedia('(hover: hover) and (pointer: fine)')
  reduceMql ??= window.matchMedia('(prefers-reduced-motion: reduce)')
  return fineMql.matches && !reduceMql.matches
}

export function usePointerGlow<T extends HTMLElement = HTMLElement>(targetRef?: RefObject<T | null>) {
  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'mouse' || !glowEnabled()) return
      const r = e.currentTarget.getBoundingClientRect()
      const node = targetRef?.current ?? e.currentTarget
      node.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(1)}px`)
      node.style.setProperty('--my', `${(e.clientY - r.top).toFixed(1)}px`)
    },
    [targetRef],
  )
  return { onPointerMove }
}

/**
 * Wraps a card with the luminous glow edge.
 *
 * Structure: a STATIONARY outer host (receives pointer events, is measured, and
 * holds --mx/--my, which inherit down) and an inner glow layer that carries the
 * radius, the masked edge and the hover lift. Because the lift is applied to the
 * inner layer only (driven by `.rc-host:hover`), the measured rect and hit area
 * never move under the cursor. The inner layer never clips its child, so the
 * glow always paints above images and stretched-link overlays.
 */
export function RaycastGlowCard({
  as: Tag = 'div',
  children,
  className = '',
  radius,
  lift = true,
  style,
}: {
  as?: ElementType
  children: ReactNode
  className?: string
  radius?: number
  /** Hover elevation (Day −3px / Night −2px). */
  lift?: boolean
  style?: CSSProperties
}) {
  const { onPointerMove } = usePointerGlow()
  return (
    <Tag onPointerMove={onPointerMove} className={`rc-host ${className}`} style={style}>
      <div
        className={`rc-glow ${lift ? 'rc-lift' : ''} h-full`}
        style={radius !== undefined ? { borderRadius: radius } : undefined}
      >
        {children}
      </div>
    </Tag>
  )
}
