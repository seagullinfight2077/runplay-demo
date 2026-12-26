import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLang, tx, ui } from '../i18n'
import { useMediaQuery } from '../hooks/useMediaQuery'

const ROTATE_MS = 2800

/**
 * Hero H1 with a 3D spring blur-flip rotating phrase. Every phrase is stacked
 * invisibly in the same grid cell, so the box is always sized to the largest
 * phrase → zero layout shift on desktop and 390px mobile. Screen readers get
 * the stable full headline; the rotating span is aria-hidden.
 */
export function KineticHeadline() {
  const { lang } = useLang()
  // Reactive: flips live if the OS reduced-motion preference changes mid-session.
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [idx, setIdx] = useState(0)
  const phrases = ui.hero.headlinePhrases

  useEffect(() => {
    if (reduce) return
    const id = window.setInterval(() => {
      if (!document.hidden) setIdx(i => (i + 1) % phrases.length)
    }, ROTATE_MS)
    return () => window.clearInterval(id)
  }, [reduce, phrases.length])

  const current = reduce ? 0 : idx

  return (
    <motion.h1
      key={`h1-${lang}`}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="display-1 mx-auto max-w-[20ch] text-balance text-ink"
    >
      <span className="sr-only">{tx(ui.hero.headline, lang)}</span>
      <span aria-hidden="true" className="block">
        <span className="block">{tx(ui.hero.headlinePrefix, lang)}</span>
        <span className="grid justify-items-center [perspective:800px]">
          {phrases.map((p, i) => (
            <span key={`size-${i}`} className="invisible col-start-1 row-start-1 pb-[0.08em]">
              {tx(p, lang)}
            </span>
          ))}
          {reduce ? (
            <span className="ink-gradient col-start-1 row-start-1 pb-[0.08em]">{tx(phrases[0], lang)}</span>
          ) : (
            <AnimatePresence initial={false}>
              <motion.span
                key={`${lang}-${current}`}
                className="ink-gradient col-start-1 row-start-1 pb-[0.08em] [transform-origin:50%_100%]"
                initial={{ opacity: 0, y: '0.45em', rotateX: -70, filter: 'blur(10px)' }}
                animate={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: '-0.45em', rotateX: 70, filter: 'blur(10px)' }}
                transition={{
                  type: 'spring',
                  stiffness: 180,
                  damping: 22,
                  mass: 0.9,
                  opacity: { duration: 0.35 },
                  filter: { duration: 0.4 },
                }}
              >
                {tx(phrases[current], lang)}
              </motion.span>
            </AnimatePresence>
          )}
        </span>
      </span>
    </motion.h1>
  )
}
