import { useTheme } from '../theme'

/** Only the active theme's logo is ever requested (no alternate-theme warming). */
const logo = (night: boolean) => `${import.meta.env.BASE_URL}${night ? 'logo-night.png' : 'logo-day.png'}`

/** Official RunPlay logo: brushed-titanium Möbius (Day) · matte white stone (Night). */
export function Emblem({ className = 'h-7 w-7' }: { className?: string }) {
  const night = useTheme().theme === 'dark'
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
