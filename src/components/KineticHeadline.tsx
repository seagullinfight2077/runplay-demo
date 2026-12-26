import { useEffect, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion, animate } from 'framer-motion'
import { useLang, tx, ui } from '../i18n'

const ROTATE_MS = 2800
const TARGET = 12480
const fmt = new Intl.NumberFormat('en-US')

/**
 * Hero H1 with a 3D spring blur-flip rotating phrase. Every phrase is stacked
 * invisibly in the same grid cell, so the box is always sized to the largest
 * phrase → zero layout shift on desktop and 390px mobile. Screen readers get
 * the stable full headline; the rotating span is aria-hidden.
 */
export function KineticHeadline() {
  const { lang } = useLang()
  const reduce = useReducedMotion()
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
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="display-1 mx-auto max-w-[18ch] text-balance text-ink"
    >
      <span className="sr-only">{tx(ui.hero.headline, lang)}</span>
      <span aria-hidden="true" className="block">
        <span className="block">{tx(ui.hero.headlinePrefix, lang)}</span>
        <span className="grid justify-items-center [perspective:800px]" aria-live="off">
          {phrases.map((p, i) => (
            <span key={`size-${i}`} className="invisible col-start-1 row-start-1 pb-[0.08em]">
              {tx(p, lang)}
            </span>
          ))}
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
        </span>
      </span>
    </motion.h1>
  )
}

/** Stripe-style frosted live pill with a spring rolling counter. */
export function LiveTicker() {
  const { lang } = useLang()
  const reduce = useReducedMotion()
  const [n, setN] = useState(reduce ? TARGET : 0)

  useEffect(() => {
    if (reduce) {
      setN(TARGET)
      return
    }
    const controls = animate(0, TARGET, {
      duration: 1.8,
      delay: 0.35,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: v => setN(Math.round(v)),
    })
    return () => controls.stop()
  }, [reduce])

  const [before, after] = tx(ui.hero.ticker, lang).split('{n}')
  const finalText = `${before}${fmt.format(TARGET)}${after}`

  return (
    <motion.p
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="mb-6 inline-flex max-w-full items-center gap-2 rounded-full border border-black/[0.08] bg-white/70 px-3.5 py-1.5 text-[12px] font-medium text-ink sm:text-[13px] shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,113,227,0.25)] backdrop-blur-md"
    >
      <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-br from-accent to-[#10B981]" />
      </span>
      <span className="sr-only">{finalText}</span>
      <span aria-hidden="true" className="min-w-0 text-pretty leading-snug">
        {before}
        <span className="inline-grid tabular-nums">
          <span className="invisible col-start-1 row-start-1">{fmt.format(TARGET)}</span>
          <span className="col-start-1 row-start-1 text-right">{fmt.format(n)}</span>
        </span>
        {after}
      </span>
    </motion.p>
  )
}
