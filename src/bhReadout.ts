/**
 * Night "RS" depth readout: one source of truth for every decorative depth
 * number on screen (right-edge HUD, hero coordinates, aperture captions).
 * The black hole engine publishes the same eased progress it draws and shows in
 * its HUD; subscribers are plain DOM nodes updated directly — no React renders.
 */
let current = '0.00'
const nodes = new Set<HTMLElement>()

export function publishRs(text: string) {
  current = text
  nodes.forEach(n => {
    n.textContent = text
  })
}

/** Ref callback: registers a node as a live RS readout (React 19 cleanup form). */
export function rsReadoutRef(el: HTMLElement | null) {
  if (!el) return
  el.textContent = current
  nodes.add(el)
  return () => {
    nodes.delete(el)
  }
}
