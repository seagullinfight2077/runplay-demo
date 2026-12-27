import { motion, useScroll, useTransform } from 'framer-motion'
import { useMediaQuery } from '../hooks/useMediaQuery'

/**
 * Night hero lockup: giant sculptural RUN / PLAY floating over the live black
 * hole. Real DOM text (decorative — the section's sr-only <h1> carries the
 * accessible title), built from three aligned layers per word:
 *   ::before  — machined extrusion + contact / ambient shadows (separation from the disk)
 *   .bh-face  — white → brushed-silver metallic fill (background-clip: text)
 *   ::after   — top-lit specular bevel edge
 * As the descent begins the lockup drifts toward the viewer and dissolves
 * (scroll-linked motion values; no React renders). Static under reduced motion —
 * reactive to live preference changes, and without any scroll subscription.
 */
export function HorizonLockup() {
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)')
  return reduce ? <StaticLockup /> : <DriftingLockup />
}

function DriftingLockup() {
  const { scrollY } = useScroll()
  const y = useTransform(scrollY, [0, 720], [0, -96])
  const scale = useTransform(scrollY, [0, 720], [1, 1.1])
  const opacity = useTransform(scrollY, [0, 160, 620], [1, 1, 0])

  return (
    <motion.div aria-hidden="true" style={{ y, scale, opacity }} className="bh-lockup">
      <Words />
    </motion.div>
  )
}

function StaticLockup() {
  return (
    <div aria-hidden="true" className="bh-lockup">
      <Words />
    </div>
  )
}

function Words() {
  return (
    <>
      <span className="bh-word bh-word-run" data-text="RUN">
        <span className="bh-face">RUN</span>
      </span>
      <span className="bh-word bh-word-play" data-text="PLAY">
        <span className="bh-face">PLAY</span>
      </span>
    </>
  )
}
