import { useState, useEffect, useRef, type KeyboardEvent } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Copy, Check, ArrowRight, ChevronRight } from 'lucide-react'
import { useLang, tx, ui, resolveDefault } from '../i18n'
import { exhibits, fillPrompt } from '../data'
import type { Exhibit, WorkflowEdits } from '../data'
import { copyText } from '../clipboard'
import type { Lang } from '../i18n'
import { PromptView } from './PromptView'

const featured = exhibits.slice(0, 3)

export function Hero({
  edits,
  onEdit,
  onOpenRemix,
  onExplore,
}: {
  edits: WorkflowEdits
  onEdit: (id: number, key: string, value: string) => void
  onOpenRemix: (id: number) => void
  onExplore: () => void
}) {
  const { lang } = useLang()
  const [active, setActive] = useState(0)
  const [copied, setCopied] = useState(false)
  const [pulseKey, setPulseKey] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const [showMissing, setShowMissing] = useState(false)
  const copiedTimer = useRef<number | undefined>(undefined)
  const toastTimer = useRef<number | undefined>(undefined)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const wf = featured[active]
  const wfEdits = edits[wf.id] ?? {}
  const heroInputs = wf.inputs.slice(0, 2)
  const vars = Object.fromEntries(
    wf.inputs.map(i => [i.key, wfEdits[i.key] ?? resolveDefault(i.defaultValue, lang)]),
  )

  const missing = wf.inputs.filter(i => !vars[i.key]?.trim()).map(i => i.key)

  useEffect(
    () => () => {
      clearTimeout(copiedTimer.current)
      clearTimeout(toastTimer.current)
    },
    [],
  )

  const flash = (msg: string) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3800)
  }

  const selectWorkflow = (idx: number) => {
    setActive(idx)
    setCopied(false)
    setShowMissing(false)
    setPulseKey(k => k + 1)
  }

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const last = featured.length - 1
    let next: number
    switch (e.key) {
      case 'ArrowRight':
        next = idx === last ? 0 : idx + 1
        break
      case 'ArrowLeft':
        next = idx === 0 ? last : idx - 1
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = last
        break
      default:
        return
    }
    e.preventDefault()
    selectWorkflow(next)
    tabRefs.current[next]?.focus()
  }

  const handleChange = (key: string, value: string) => {
    onEdit(wf.id, key, value)
    setPulseKey(k => k + 1)
  }

  const handleCopy = async () => {
    if (missing.length > 0) {
      setShowMissing(true)
      flash(tx(ui.drawer.toastMissing, lang))
      const firstVisible = heroInputs.find(i => missing.includes(i.key))
      if (firstVisible) document.getElementById(`hero-${wf.id}-${firstVisible.key}`)?.focus({ preventScroll: true })
      return
    }
    try {
      await copyText(fillPrompt(tx(wf.prompt, lang), vars))
      setCopied(true)
      clearTimeout(copiedTimer.current)
      copiedTimer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      flash(tx(ui.drawer.toastClipboardError, lang))
    }
  }

  const openRemix = () => onOpenRemix(wf.id)

  return (
    <section id="top" className="relative px-4 pt-28 pb-4 md:px-6 md:pt-32">
      <div className="mx-auto max-w-4xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-[13px] font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
          </span>
          {tx(ui.hero.eyebrow, lang)}
        </motion.div>

        <motion.h1
          key={`h1-${lang}`}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="display-1 mx-auto max-w-[15ch] text-balance text-ink"
        >
          {tx(ui.hero.headline, lang)}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto mt-5 max-w-[38rem] text-pretty text-[17px] leading-relaxed text-ink-2 md:text-xl md:leading-relaxed"
        >
          {tx(ui.hero.subtitle, lang)}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"
        >
          <button
            type="button"
            onClick={onExplore}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-ink px-7 text-[15px] font-medium text-white transition-colors hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {tx(ui.hero.ctaPrimary, lang)}
          </button>
          <button
            type="button"
            onClick={openRemix}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1 rounded-full border border-black/[0.12] bg-white px-7 text-[15px] font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {tx(ui.hero.ctaSecondary, lang)}
            <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </motion.div>
      </div>

      {/* ── Apple product showcase frame ─────────────────────────── */}
      <motion.div
        id="studio"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto mt-12 max-w-[1200px] scroll-mt-20 rounded-[28px] border border-black/[0.06] bg-studio p-3 sm:p-5 md:mt-16 md:p-7"
      >
        {/* Header row: label + workflow tabs */}
        <div className="flex flex-col gap-4 px-1 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
            </span>
            <span className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{tx(ui.console.label, lang)}</span>
            <span className="text-[13px] text-ink-2">
              · <span id="studio-tablist-label">{tx(ui.console.chooseWorkflow, lang)}</span>
            </span>
          </div>

          <div>
            <div
              role="tablist"
              aria-labelledby="studio-tablist-label"
              className="grid grid-cols-3 rounded-[22px] bg-black/[0.05] p-1 sm:flex sm:rounded-full">
              {featured.map((w, idx) => {
                const isActive = idx === active
                return (
                  <button
                    key={w.id}
                    ref={el => {
                      tabRefs.current[idx] = el
                    }}
                    id={`studio-tab-${w.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls="studio-panel"
                    tabIndex={isActive ? 0 : -1}
                    title={tx(w.title, lang)}
                    onClick={() => selectWorkflow(idx)}
                    onKeyDown={e => onTabKeyDown(e, idx)}
                    className={`relative flex min-h-[44px] cursor-pointer items-center justify-center rounded-[18px] px-2 text-center text-[13px] leading-tight sm:whitespace-nowrap sm:rounded-full sm:px-4 sm:text-[13.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      isActive ? 'text-ink' : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="studio-tab"
                        className="absolute inset-0 rounded-[18px] sm:rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.05]"
                        transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
                      />
                    )}
                    <span className="relative z-10">{tx(w.tabTitle, lang)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div id="studio-panel" role="tabpanel" aria-labelledby={`studio-tab-${wf.id}`} className="mt-5 md:mt-6">
          <Pipeline exhibit={wf} lang={lang} restartKey={pulseKey} />

          <div className="mt-3 grid grid-cols-1 gap-3 md:mt-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-4">
            {/* Left: live parameters */}
            <div className="rounded-[20px] border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] md:p-6">
              <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{tx(ui.console.customize, lang)}</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{tx(ui.console.customizeHint, lang)}</p>
              <div className="mt-5 space-y-4">
                {heroInputs.map(inp => {
                  const id = `hero-${wf.id}-${inp.key}`
                  const invalid = showMissing && missing.includes(inp.key)
                  return (
                    <div key={id}>
                      <label htmlFor={id} className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-ink">
                        {tx(inp.label, lang)}
                        {invalid && <span className="text-[12px] font-medium text-[#B3261E]">{tx(ui.drawer.required, lang)}</span>}
                      </label>
                      <input
                        id={id}
                        type="text"
                        value={vars[inp.key]}
                        aria-invalid={invalid || undefined}
                        onChange={e => handleChange(inp.key, e.target.value)}
                        spellCheck={false}
                        className={`h-12 w-full rounded-xl border bg-white px-4 text-base text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-2 focus:ring-4 md:h-11 md:text-[15px] ${
                          invalid
                            ? 'border-[#B3261E] focus:ring-[#B3261E]/15'
                            : 'border-black/[0.12] hover:border-black/20 focus:border-accent focus:ring-accent/25'
                        }`}
                      />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Right: live prompt */}
            <div className="flex min-w-0 flex-col rounded-[20px] border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] md:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{tx(ui.console.preview, lang)}</h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(0,113,227,0.08)] px-2.5 py-1 text-[12px] font-medium text-accent-ink">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  {tx(ui.console.live, lang)}
                </span>
              </div>
              <div
                className="soft-scroll mt-4 max-h-[200px] flex-1 overflow-y-auto overscroll-contain whitespace-pre-wrap rounded-xl bg-studio/60 p-4 text-[14px] leading-[1.7] text-ink [overflow-wrap:anywhere] md:max-h-[188px]"
                data-lenis-prevent
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${wf.id}-${lang}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                  >
                    <PromptView template={tx(wf.prompt, lang)} vars={vars} />
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    copied
                      ? 'border-[rgba(0,113,227,0.22)] bg-[rgba(0,113,227,0.08)] text-accent-ink'
                      : 'border-black/[0.12] bg-white text-ink hover:bg-studio'
                  }`}
                >
                  {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  <span aria-live="polite">{copied ? tx(ui.console.copied, lang) : tx(ui.console.copy, lang)}</span>
                </button>
                <button
                  type="button"
                  onClick={openRemix}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white transition-colors hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {tx(ui.console.openRemix, lang)}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {toast && (
          <motion.div
            key="hero-toast"
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.25 }}
            className="fixed bottom-6 left-1/2 z-[70] w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-center text-sm font-medium text-white shadow-[0_12px_32px_rgba(0,0,0,0.18)]"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

/* ── Animated 4-step pipeline with traveling blue signal ─────────── */

const TICK = 950
const CYCLE = 6 // 4 steps + 2 rest ticks

function Pipeline({ exhibit, lang, restartKey }: { exhibit: Exhibit; lang: Lang; restartKey: number }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.1 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    setTick(0)
  }, [restartKey, exhibit.id])

  useEffect(() => {
    if (reduce || !visible) return
    const id = window.setInterval(() => setTick(t => (t + 1) % CYCLE), TICK)
    return () => window.clearInterval(id)
  }, [reduce, visible, restartKey, exhibit.id])

  const step = reduce ? 3 : Math.min(tick, 3)
  const resting = !reduce && tick > 3
  const pos = 12.5 + step * 25

  return (
    <div ref={ref} className="relative">
      {/* Rail (sm+) */}
      <div className="relative mb-3 hidden h-4 sm:block" aria-hidden="true">
        <div className="absolute top-1/2 h-px -translate-y-1/2 bg-black/[0.10]" style={{ left: '12.5%', right: '12.5%' }} />
        <motion.div
          className="absolute top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-accent"
          style={{ left: '12.5%' }}
          animate={{ width: `${step * 25}%`, opacity: resting ? 0.35 : 1 }}
          transition={{ duration: tick === 0 ? 0 : TICK / 1000 - 0.1, ease: [0.4, 0, 0.2, 1] }}
        />
        {[0, 1, 2, 3].map(i => (
          <span
            key={i}
            className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-colors duration-300 ${
              i <= step ? 'border-accent bg-white' : 'border-black/15 bg-white'
            }`}
            style={{ left: `${12.5 + i * 25}%` }}
          />
        ))}
        <motion.span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_0_5px_rgba(0,113,227,0.15)]"
          animate={{ left: `${pos}%`, scale: resting ? 0.6 : 1, opacity: resting ? 0 : 1 }}
          transition={{ duration: tick === 0 ? 0 : TICK / 1000 - 0.1, ease: [0.4, 0, 0.2, 1] }}
        />
      </div>

      <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3 md:gap-4">
        {exhibit.steps.map((s, i) => {
          const isCurrent = !resting && i === step
          const done = i <= step
          return (
            <li
              key={`${exhibit.id}-${i}`}
              className={`relative rounded-2xl border bg-white px-4 py-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] transition-[border-color,box-shadow] duration-300 md:px-5 md:py-4 ${
                isCurrent ? 'border-[rgba(0,113,227,0.35)] shadow-[0_0_0_4px_rgba(0,113,227,0.08)]' : 'border-black/[0.06]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[12px] font-medium ${done ? 'text-accent-ink' : 'text-ink-2'}`}>
                  {tx(ui.console.step, lang)} {i + 1}
                </span>
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${done ? 'bg-accent' : 'bg-black/15'}`}
                  aria-hidden="true"
                />
              </div>
              <div className="mt-1 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink md:text-base">
                {tx(s, lang)}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
