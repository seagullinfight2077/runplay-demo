import { useState, useEffect, useRef, useCallback, type KeyboardEvent } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Copy, Check, ArrowRight, ChevronRight, Play, RotateCcw, Loader2 } from 'lucide-react'
import { useLang, tx, ui, resolveDefault } from '../i18n'
import { exhibits, fillPrompt } from '../data'
import type { Exhibit, WorkflowEdits } from '../data'
import { copyText } from '../clipboard'
import type { Lang } from '../i18n'
import { PromptView } from './PromptView'
import { MagneticBackdrop } from './MagneticBackdrop'
import { MagneticButton } from './MagneticButton'
import { KineticHeadline, LiveTicker } from './KineticHeadline'
import { LiveSimulator, type SimPhase } from './LiveSimulator'
import { validateInputs, errorMessage, errorToast } from '../validation'

/** Pipeline steps light up at these offsets (ms); the run completes at SIM_DONE. */
const STEP_AT = [0, 450, 900, 1350] as const
const SIM_DONE = 1800
type ConsoleView = 'prompt' | 'output'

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
  const reduceMotion = useReducedMotion() ?? false
  const [active, setActive] = useState(0)
  const [copied, setCopied] = useState(false)
  const [pulseKey, setPulseKey] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const [showMissing, setShowMissing] = useState(false)
  const copiedTimer = useRef<number | undefined>(undefined)
  const toastTimer = useRef<number | undefined>(undefined)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  // ── Live simulation state ──
  const [phase, setPhase] = useState<SimPhase>('idle')
  const [lit, setLit] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [view, setView] = useState<ConsoleView>('prompt')
  const simTimers = useRef<number[]>([])
  const elapsedTimer = useRef<number | undefined>(undefined)

  const clearSim = useCallback(() => {
    simTimers.current.forEach(id => window.clearTimeout(id))
    simTimers.current = []
    window.clearInterval(elapsedTimer.current)
    elapsedTimer.current = undefined
  }, [])

  const resetSim = useCallback(() => {
    clearSim()
    setPhase('idle')
    setLit(0)
    setElapsed(0)
  }, [clearSim])

  // Cancel any in-flight run on language change and on unmount
  useEffect(() => {
    resetSim()
  }, [lang, resetSim])
  useEffect(() => clearSim, [clearSim])

  const wf = featured[active]
  const wfEdits = edits[wf.id] ?? {}
  const heroInputs = wf.inputs.slice(0, 2)
  const vars = Object.fromEntries(
    wf.inputs.map(i => [i.key, wfEdits[i.key] ?? resolveDefault(i.defaultValue, lang)]),
  )

  // One validation source for Copy AND Run (required fields, currency codes, duration limits)
  const errors = validateInputs(wf.inputs, vars)
  const invalidKeys = Object.keys(errors)
  const hasErrors = invalidKeys.length > 0

  // If a parameter becomes invalid after a run (here or in the Drawer), return to idle
  // rather than rendering output from silently substituted values.
  useEffect(() => {
    if (hasErrors) resetSim()
  }, [hasErrors, resetSim])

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
    if (idx !== active) {
      resetSim()
      setView('prompt')
    }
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

  /** Returns true (and surfaces the problem) when any parameter is invalid. */
  const guardInvalid = () => {
    if (invalidKeys.length === 0) return false
    setShowMissing(true)
    flash(errorToast(errors, lang))
    const firstVisible = heroInputs.find(i => invalidKeys.includes(i.key))
    if (firstVisible) document.getElementById(`hero-${wf.id}-${firstVisible.key}`)?.focus({ preventScroll: true })
    else onOpenRemix(wf.id) // the offending field is only editable in the full Remix drawer
    return true
  }

  const handleCopy = async () => {
    if (guardInvalid()) return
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

  const runSim = () => {
    if (guardInvalid()) return
    clearSim()
    const t0 = performance.now()
    setPhase('running')
    setLit(0)
    setElapsed(0)
    setView('output')
    STEP_AT.forEach((at, i) => {
      simTimers.current.push(window.setTimeout(() => setLit(i + 1), at))
    })
    elapsedTimer.current = window.setInterval(() => setElapsed(performance.now() - t0), 50)
    simTimers.current.push(
      window.setTimeout(() => {
        window.clearInterval(elapsedTimer.current)
        elapsedTimer.current = undefined
        setElapsed(SIM_DONE)
        setPhase('done')
      }, SIM_DONE),
    )
  }

  const running = phase === 'running'
  const runLabel = running ? ui.console.running : phase === 'done' ? ui.console.runAgain : ui.console.run
  const statusLabel = running ? ui.console.statusRunning : phase === 'done' ? ui.console.statusDone : ui.console.statusIdle

  return (
    <section id="top" className="relative isolate px-4 pt-36 pb-4 md:px-6 md:pt-32">
      <MagneticBackdrop />
      <div className="relative mx-auto max-w-4xl text-center">
        <LiveTicker />

        <KineticHeadline />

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
        data-running={running}
        className="border-beam relative mx-auto mt-12 max-w-[1200px] scroll-mt-28 md:scroll-mt-20 rounded-[28px] border border-black/[0.06] bg-studio p-3 sm:p-5 md:mt-16 md:p-7"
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
                        layoutId={reduceMotion ? undefined : 'studio-tab'}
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
          <Pipeline exhibit={wf} lang={lang} restartKey={pulseKey} phase={phase} lit={lit} />

          <div className="mt-3 grid grid-cols-1 gap-3 md:mt-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-4">
            {/* Left: live parameters */}
            <div className="rounded-[20px] border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] md:p-6">
              <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{tx(ui.console.customize, lang)}</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{tx(ui.console.customizeHint, lang)}</p>
              <div className="mt-5 space-y-4">
                {heroInputs.map(inp => {
                  const id = `hero-${wf.id}-${inp.key}`
                  const err = showMissing ? errors[inp.key] : undefined
                  const invalid = !!err
                  return (
                    <div key={id} className="min-w-0">
                      <label htmlFor={id} className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 text-[13px] font-medium text-ink">
                        {tx(inp.label, lang)}
                        {err && (
                          <span id={`${id}-err`} className="text-[12px] font-medium text-[#B3261E]">
                            {errorMessage(err, lang)}
                          </span>
                        )}
                      </label>
                      <input
                        id={id}
                        type="text"
                        value={vars[inp.key]}
                        aria-invalid={invalid || undefined}
                        aria-describedby={err ? `${id}-err` : undefined}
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

            {/* Right: live prompt / live output console */}
            <div className="flex min-w-0 flex-col rounded-[20px] border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">
                  {tx(view === 'prompt' ? ui.console.preview : ui.console.outputTitle, lang)}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div role="group" aria-label={tx(ui.console.viewLabel, lang)} className="flex rounded-full bg-black/[0.05] p-1">
                    {(['prompt', 'output'] as const).map(v => {
                      const on = view === v
                      return (
                        <button
                          key={v}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setView(v)}
                          className={`relative flex min-h-11 cursor-pointer items-center whitespace-nowrap rounded-full px-3.5 text-[12.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                            on ? 'text-ink' : 'text-ink-2 hover:text-ink'
                          }`}
                        >
                          {on && (
                            <motion.span
                              layoutId={reduceMotion ? undefined : 'console-view'}
                              className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.05]"
                              transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
                            />
                          )}
                          <span className="relative z-10">{tx(v === 'prompt' ? ui.console.viewPrompt : ui.console.viewOutput, lang)}</span>
                        </button>
                      )
                    })}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium tabular-nums ${
                      phase === 'done' ? 'bg-[rgba(16,185,129,0.12)] text-[#047857]' : 'bg-[rgba(0,113,227,0.08)] text-accent-ink'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${phase === 'done' ? 'bg-[#10B981]' : 'bg-accent'} ${running ? 'animate-pulse' : ''}`}
                      aria-hidden="true"
                    />
                    {phase === 'idle' ? tx(ui.console.live, lang) : tx(statusLabel, lang)}
                    {phase !== 'idle' && <span>{(elapsed / 1000).toFixed(2)}s</span>}
                  </span>
                </div>
              </div>
              <p className="sr-only" aria-live="polite">
                {running ? tx(ui.console.announceRunning, lang) : phase === 'done' ? tx(ui.console.announceDone, lang) : ''}
              </p>
              <div
                className={`soft-scroll mt-4 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain rounded-xl bg-studio/60 p-4 [overflow-wrap:anywhere] ${
                  view === 'prompt'
                    ? 'max-h-[200px] whitespace-pre-wrap text-[14px] leading-[1.7] text-ink [overflow-wrap:anywhere] md:max-h-[188px]'
                    : 'min-h-[200px] max-h-[380px]'
                }`}
                data-lenis-prevent
              >
                <AnimatePresence mode="wait" initial={false}>
                  {view === 'prompt' ? (
                    <motion.div
                      key={`prompt-${wf.id}-${lang}`}
                      className="min-w-0"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                    >
                      <PromptView template={tx(wf.prompt, lang)} vars={vars} />
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`output-${wf.id}-${lang}`}
                      className="h-full min-w-0"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                    >
                      <LiveSimulator exhibit={wf} vars={vars} lang={lang} phase={phase} lit={lit} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-end">
                <MagneticButton
                  type="button"
                  onClick={runSim}
                  disabled={running}
                  aria-busy={running || undefined}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-accent to-[#4F46E5] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(0,113,227,0.6)] transition-[filter,box-shadow] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-progress sm:mr-auto"
                >
                  {running ? (
                    <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  ) : phase === 'done' ? (
                    <RotateCcw size={15} aria-hidden="true" />
                  ) : (
                    <Play size={14} aria-hidden="true" />
                  )}
                  <span>{tx(runLabel, lang).replace(/^[▶↻]\s*/, '')}</span>
                </MagneticButton>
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
            className="toast-pos fixed left-1/2 z-[65] w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-center text-sm font-medium text-white shadow-[0_12px_32px_rgba(0,0,0,0.18)]"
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

function Pipeline({
  exhibit,
  lang,
  restartKey,
  phase,
  lit,
}: {
  exhibit: Exhibit
  lang: Lang
  restartKey: number
  phase: SimPhase
  lit: number
}) {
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

  const sim = phase !== 'idle'

  useEffect(() => {
    if (reduce || !visible || sim) return
    const id = window.setInterval(() => setTick(t => (t + 1) % CYCLE), TICK)
    return () => window.clearInterval(id)
  }, [reduce, visible, restartKey, exhibit.id, sim])

  // During a live run the simulation drives the rail; otherwise the ambient loop does.
  const step = sim ? lit - 1 : reduce ? 3 : Math.min(tick, 3)
  const resting = sim ? phase === 'done' : !reduce && tick > 3
  const pos = 12.5 + Math.max(step, 0) * 25
  const railDur = sim ? 0.4 : tick === 0 ? 0 : TICK / 1000 - 0.1

  return (
    <div ref={ref} className="relative">
      {/* Rail (sm+) */}
      <div className="relative mb-3 hidden h-4 sm:block" aria-hidden="true">
        <div className="absolute top-1/2 h-px -translate-y-1/2 bg-black/[0.10]" style={{ left: '12.5%', right: '12.5%' }} />
        <motion.div
          className="absolute top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-accent"
          style={{ left: '12.5%' }}
          animate={{ width: `${Math.max(step, 0) * 25}%`, opacity: resting && !sim ? 0.35 : 1 }}
          transition={{ duration: railDur, ease: [0.4, 0, 0.2, 1] }}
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
          animate={{ left: `${pos}%`, scale: resting || step < 0 ? 0.6 : 1, opacity: resting || step < 0 ? 0 : 1 }}
          transition={{ duration: railDur, ease: [0.4, 0, 0.2, 1] }}
        />
      </div>

      <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3 md:gap-4">
        {exhibit.steps.map((s, i) => {
          const isCurrent = !resting && i === step
          const done = i <= step
          const checked = sim && (phase === 'done' || i < step)
          return (
            <motion.li
              key={`${exhibit.id}-${i}`}
              animate={sim && isCurrent && !reduce ? { scale: [1, 1.035, 1] } : { scale: 1 }}
              transition={{ type: 'tween', duration: 0.32, ease: 'easeInOut', times: [0, 0.5, 1] }}
              className={`relative min-w-0 rounded-2xl border bg-white px-4 py-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] transition-[border-color,box-shadow] duration-300 md:px-5 md:py-4 ${
                isCurrent ? 'border-[rgba(0,113,227,0.35)] shadow-[0_0_0_4px_rgba(0,113,227,0.08)]' : 'border-black/[0.06]'
              }`}
            >
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span className={`min-w-0 text-[12px] font-medium ${done ? 'text-accent-ink' : 'text-ink-2'}`}>
                  {tx(ui.console.step, lang)} {i + 1}
                  {checked && <span className="ml-1.5 tabular-nums text-ink-2">· {(STEP_AT[i] + 450) / 1000}s</span>}
                </span>
                {checked ? (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-accent text-white" aria-hidden="true">
                    <Check size={10} strokeWidth={3} />
                  </span>
                ) : sim && isCurrent ? (
                  <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
                  </span>
                ) : (
                  <span
                    className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${done ? 'bg-accent' : 'bg-black/15'}`}
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="mt-1 min-w-0 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink [overflow-wrap:anywhere] md:text-base">
                {tx(s, lang)}
              </div>
            </motion.li>
          )
        })}
      </ol>
    </div>
  )
}
