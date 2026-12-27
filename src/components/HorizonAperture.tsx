import { useTheme } from '../theme'
import { rsReadoutRef } from '../bhReadout'

/**
 * Night only: a clear cinematic "Horizon Aperture" between sections — open air
 * so the scroll-scrubbed black hole (curve, skim, lensing ring) is actually seen.
 * Carries a tiny decorative mono caption whose RS figure is the live descent
 * depth (the same eased value as the right-edge HUD and the hero readout, so no
 * two depth numbers on screen ever disagree). `short` replaces the full label on
 * narrow phones. Renders nothing in Day.
 */
export function HorizonAperture({
  label,
  short,
  variant = 'beat',
  align = 'left',
}: {
  label: string
  short?: string
  variant?: 'beat' | 'wide' | 'finale'
  align?: 'left' | 'right'
}) {
  const night = useTheme().theme === 'dark'
  if (!night) return null
  return (
    <div aria-hidden="true" className={`bh-aperture bh-aperture-${variant}`} data-align={align}>
      <span className="bh-aperture-cap">
        <span>
          <span className="bh-rs">
            <span ref={rsReadoutRef} /> RS
          </span>
          <span className={short ? 'bh-cap-long' : undefined}> · {label}</span>
          {short && <span className="bh-cap-short"> · {short}</span>}
        </span>
      </span>
    </div>
  )
}
