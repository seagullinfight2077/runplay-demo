/** Legacy copy path for non-secure contexts / browsers without the async Clipboard API. */
function legacyCopy(text: string): boolean {
  const active = document.activeElement as HTMLElement | null
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.top = '0'
  ta.style.left = '0'
  ta.style.opacity = '0'
  ta.style.pointerEvents = 'none'
  document.body.appendChild(ta)
  let ok = false
  try {
    ta.select()
    ta.setSelectionRange(0, text.length)
    ok = document.execCommand('copy')
  } catch {
    ok = false
  } finally {
    ta.remove()
    active?.focus({ preventScroll: true })
  }
  return ok
}

/**
 * Copy text to the clipboard. Must be called synchronously inside the user's
 * click handler (before anything like window.open steals focus/activation).
 * Never throws synchronously; always returns a promise.
 */
export function copyText(text: string): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(err => {
        if (legacyCopy(text)) return
        throw err
      })
    }
    return legacyCopy(text) ? Promise.resolve() : Promise.reject(new Error('Clipboard unavailable'))
  } catch (err) {
    return legacyCopy(text) ? Promise.resolve() : Promise.reject(err)
  }
}
