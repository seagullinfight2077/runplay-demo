import { useEffect } from 'react'
import { useTheme } from '../theme'

const logo = (night: boolean) => `${import.meta.env.BASE_URL}${night ? 'logo-night.png' : 'logo-day.png'}`

let warmed = false
/** Warm the alternate-theme logo once the page is idle so the first toggle doesn't flash. */
function warmAlternate(night: boolean) {
  if (warmed || typeof window === 'undefined') return
  warmed = true
  const run = () => {
    const img = new Image()
    img.decoding = 'async'
    img.src = logo(!night)
  }
  const idle = () => ('requestIdleCallback' in window ? window.requestIdleCallback(run, { timeout: 3000 }) : setTimeout(run, 1000))
  if (document.readyState === 'complete') idle()
  else window.addEventListener('load', idle, { once: true })
}

/** Official RunPlay logo: brushed-titanium Möbius (Day) · matte white stone (Night). */
export function Emblem({ className = 'h-7 w-7' }: { className?: string }) {
  const night = useTheme().theme === 'dark'
  useEffect(() => warmAlternate(night), [night])
  return (
    <img
      src={logo(night)}
      alt="RunPlay"
      width={512}
      height={512}
      decoding="async"
      className={`${className} shrink-0 object-contain`}
    />
  )
}
