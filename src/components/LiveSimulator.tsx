import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { AlertCircle, ArrowRight, ArrowUpRight, Check, Copy, Info, Loader2, Play, RotateCcw, Sparkles } from 'lucide-react'
import { useLang, tx, ui, langTagMap } from '../i18n'
import type { Lang } from '../i18n'
import {
  localTitle,
  localSummary,
  formatMetric,
  isValidUrl,
  fillPrompt,
  hostOf,
  formatDate,
} from '../data'
import type { LiveItem } from '../data'
import { copyText } from '../clipboard'
import { buildSkillMarkdown } from '../skillExport'
import { PromptView } from './PromptView'
import { MagneticButton } from './MagneticButton'
import { SourceLabel, HeatMeta } from './Meta'
import { usePointerGlow } from './RaycastGlow'

export type SimPhase = 'idle' | 'running' | 'done'
type ConsoleView = 'prompt' | 'output'
export type StudioEdits = Record<string, Record<string, string>>

/**
 * UI pacing only (ms): the four compilation steps are revealed one after another so
 * the user can follow them. The actual compile is local and measured separately.
 */
const STEP_AT = [0, 260, 520, 780] as const
const SIM_DONE = 1000

/** Inputs captured at run time, so the output always reflects exactly what was compiled. */
interface RunSnapshot {
  itemId: string
  lang: Lang
  compiled: string
  skill: string
  compileMs: number
}

const fill = (s: string, map: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(map[k] ?? ''))

function promptTemplate(item: LiveItem, lang: Lang): string {
  return item.remixPrompt[lang] ?? item.remixPrompt.en ?? ''
}

export function LiveSimulator({
  items,
  runNonce,
  onOpenRemix,
  onPhaseChange,
}: {
  items: LiveItem[]
  onPhaseChange?: (phase: SimPhase) => void
  /** Increment to trigger a live run from outside (e.g. the Hero CTA). */
  runNonce: number
  onOpenRemix: (item: LiveItem, overrides: Record<string, string>) => void
}) {
  const { lang } = useLang()
  const reduce = useReducedMotion() ?? false
  const { onPointerMove: onPickGlow } = usePointerGlow()
  const [active, setActive] = useState(0)
  const [edits, setEdits] = useState<StudioEdits>({})
  const [phase, setPhase] = useState<SimPhase>('idle')
  const [lit, setLit] = useState(0)
  const [run, setRun] = useState<RunSnapshot | null>(null)
  const [view, setView] = useState<ConsoleView>('prompt')
  /** Identity (item + exact prompt text) of the last successful copy, or null. */
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [showMissing, setShowMissing] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const simTimers = useRef<number[]>([])
  /** Monotonic copy-request id: a stale clipboard resolve can never flag another item/prompt as copied. */
  const copyReq = useRef(0)
  const copiedTimer = useRef<number | undefined>(undefined)
  const toastTimer = useRef<number | undefined>(undefined)

  const item = items[active] ?? items[0]
  const itemEdits = useMemo(() => (item ? (edits[item.id] ?? {}) : {}), [edits, item])

  const vars = useMemo(() => {
    const out: Record<string, string> = {}
    if (!item) return out
    for (const v of item.remixVariables) {
      out[v.key] = itemEdits[v.key] ?? v.defaultValue[lang] ?? v.defaultValue.en ?? ''
    }
    return out
  }, [item, itemEdits, lang])

  const missing = item ? item.remixVariables.filter(v => !vars[v.key]?.trim()).map(v => v.key) : []
  const hasMissing = missing.length > 0
  const template = item ? promptTemplate(item, lang) : ''
  const compiled = fillPrompt(template, vars)

  const copyKey = item ? `${item.id}\u0000${lang}\u0000${compiled}` : ''
  const copied = copiedKey !== null && copiedKey === copyKey

  const clearSim = useCallback(() => {
    simTimers.current.forEach(id => window.clearTimeout(id))
    simTimers.current = []
  }, [])

  const resetSim = useCallback(() => {
    clearSim()
    setPhase('idle')
    setLit(0)
    setRun(null)
  }, [clearSim])

  // Cancel any in-flight run on language change and unmount.
  useEffect(() => {
    resetSim()
  }, [lang, resetSim])

  useEffect(
    () => () => {
      clearSim()
      copyReq.current += 1
      window.clearTimeout(copiedTimer.current)
      window.clearTimeout(toastTimer.current)
    },
    [clearSim],
  )

  // A field cleared after a run returns the console to idle rather than showing stale output.
  useEffect(() => {
    if (hasMissing) resetSim()
  }, [hasMissing, resetSim])

  const flash = (msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3800)
  }

  const guardMissing = (): boolean => {
    if (!item || !hasMissing) return false
    setShowMissing(true)
    flash(tx(ui.studio.toastMissing, lang))
    document.getElementById(`studio-${item.id}-${missing[0]}`)?.focus({ preventScroll: true })
    return true
  }

  const runSim = () => {
    if (!item || items.length === 0) return
    if (guardMissing()) return
    clearSim()
    // The real work: compile prompt + SKILL.md locally, and measure it honestly.
    const t0 = performance.now()
    const filled = fillPrompt(template, vars)
    const skill = buildSkillMarkdown(item, lang, filled)
    const compileMs = performance.now() - t0
    setRun({ itemId: item.id, lang, compiled: filled, skill, compileMs })
    setView('output')
    if (reduce) {
      setLit(STEP_AT.length)
      setPhase('done')
      return
    }
    setPhase('running')
    setLit(0)
    STEP_AT.forEach((at, i) => {
      simTimers.current.push(window.setTimeout(() => setLit(i + 1), at))
    })
    simTimers.current.push(window.setTimeout(() => setPhase('done'), SIM_DONE))
  }

  useEffect(() => {
    onPhaseChange?.(phase)
  }, [phase, onPhaseChange])

  // External trigger (Hero "Run Live" CTA). The ref keeps the latest closure.
  const runRef = useRef(runSim)
  useEffect(() => {
    runRef.current = runSim
  })
  const lastNonce = useRef(runNonce)
  useEffect(() => {
    if (runNonce === lastNonce.current) return
    lastNonce.current = runNonce
    runRef.current()
  }, [runNonce])

  const selectItem = (idx: number) => {
    if (idx === active) return
    resetSim()
    setActive(idx)
    setView('prompt')
    copyReq.current += 1
    window.clearTimeout(copiedTimer.current)
    setCopiedKey(null)
    setShowMissing(false)
  }

  const handleChange = (key: string, value: string) => {
    if (!item) return
    setEdits(prev => ({ ...prev, [item.id]: { ...prev[item.id], [key]: value } }))
  }

  const handleCopy = async () => {
    if (!item || guardMissing()) return
    const req = ++copyReq.current
    const key = copyKey
    try {
      await copyText(compiled)
      if (req !== copyReq.current) return
      setCopiedKey(key)
      window.clearTimeout(copiedTimer.current)
      copiedTimer.current = window.setTimeout(() => {
        if (req === copyReq.current) setCopiedKey(null)
      }, 2000)
    } catch {
      if (req === copyReq.current) flash(tx(ui.drawer.toastClipboardError, lang))
    }
  }

  if (!item) {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-[20px] border border-line/[0.06] bg-card px-6 py-10 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-studio ring-1 ring-line/[0.06]">
          <Sparkles size={18} className="text-quiet" aria-hidden="true" />
        </span>
        <p role="status" className="max-w-[42ch] text-pretty text-[14px] leading-relaxed text-ink-2">
          {tx(ui.studio.empty, lang)}
        </p>
      </div>
    )
  }

  // Snapshot integrity: output is only "compiled" for the exact inputs that were run.
  const runMatches = !!run && run.itemId === item.id && run.lang === lang
  const dirty = phase === 'done' && runMatches && run.compiled !== compiled
  const shownPhase: SimPhase = phase !== 'idle' && !runMatches ? 'idle' : phase
  const running = shownPhase === 'running'
  const done = shownPhase === 'done'
  const msText = run ? (run.compileMs < 1 ? run.compileMs.toFixed(2) : run.compileMs.toFixed(1)) : ''
  const validUrl = isValidUrl(item.url)
  const locale = langTagMap[lang]
  const stepDetails = [
    `${hostOf(item.url) || item.source} · ${fill(tx(ui.studio.snapshotDetail, lang), { d: formatDate(item.fetchedAt, locale) })}`,
    fill(tx(ui.studio.varsDetail, lang), { n: item.remixVariables.length }),
    done && run ? `SKILL.md · ${fill(tx(ui.studio.compiledIn, lang), { ms: msText })}` : 'SKILL.md',
    tx(ui.studio.readyDetail, lang),
  ]
  const runLabel = running ? ui.studio.running : done ? ui.studio.runAgain : ui.studio.run
  const statusLabel = running
    ? ui.studio.statusRunning
    : dirty
      ? ui.studio.statusDirty
      : done
        ? ui.studio.statusDone
        : ui.studio.statusReady

  return (
    <div className="min-w-0">
      {/* ── Real playbook picker ─────────────────────────── */}
      <p id="studio-picker-label" className="px-1 text-[13px] font-medium text-ink-2">
        {tx(ui.studio.choose, lang)}
      </p>
      <div role="group" aria-labelledby="studio-picker-label" className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
        {items.map((it, idx) => {
          const on = idx === active
          return (
            // Stationary host measures the pointer and drives the lift of the inner button.
            <div key={it.id} onPointerMove={onPickGlow} className="rc-host min-w-0">
            <button
              type="button"
              aria-pressed={on}
              onClick={() => selectItem(idx)}
              className={`rc-glow rc-lift group/pick relative flex h-full w-full min-h-[64px] min-w-0 cursor-pointer flex-col justify-center gap-1 rounded-2xl border px-4 py-3 text-left transition-[border-color,box-shadow,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                on
                  ? 'border-transparent bg-card shadow-[0_0_0_1.5px_rgba(15,15,17,0.85),0_8px_20px_-10px_rgba(15,15,17,0.18)] dark:shadow-[0_0_0_1.5px_rgba(245,245,247,0.85),0_0_24px_-6px_rgba(59,130,246,0.35),0_10px_24px_-10px_rgba(0,0,0,0.9)]'
                  : 'border-line/[0.06] bg-card/60 hover:border-line/[0.12] hover:bg-card'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <SourceLabel source={it.source} />
                <span className="ml-auto shrink-0 font-mono text-[12px] tabular-nums text-ink-2">{formatMetric(it)}</span>
              </span>
              <span className="truncate text-[14px] font-semibold tracking-[-0.01em] text-ink">{localTitle(it, lang)}</span>
            </button>
            </div>
          )
        })}
      </div>

      {/* ── 4-step compilation preview ───────────────────── */}
      <Pipeline phase={shownPhase} lit={lit} details={stepDetails} itemId={item.id} reduce={reduce} />
      <p className="mt-2 px-1 text-[12px] leading-relaxed text-ink-2">
        {fill(tx(ui.studio.previewNote, lang), { d: formatDate(item.fetchedAt, locale) })}
      </p>

      <div className="mt-3 grid grid-cols-1 gap-3 md:mt-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-4">
        {/* ── Left: real signal + editable variables ─────── */}
        <div className="min-w-0 rounded-[16px] bg-card p-5 shadow-[var(--card-shadow)] md:p-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <SourceLabel source={item.source} />
            <span className="font-mono text-[12px] font-medium tabular-nums text-ink">{formatMetric(item)}</span>
            <HeatMeta score={item.heatScore} label={tx(ui.common.heatBadge, lang)} className="ml-auto" />
          </div>
          <h3 className="mt-3 text-balance text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink">
            {localTitle(item, lang)}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-ink-2">{localSummary(item, lang)}</p>
          {validUrl && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex min-h-[36px] max-w-full items-center gap-1 rounded-full text-[13px] font-medium text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="truncate">{hostOf(item.url)}</span>
              <ArrowUpRight size={13} className="shrink-0" aria-hidden="true" />
            </a>
          )}

          <div className="mt-4 border-t border-line/[0.06] pt-4">
            <h4 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{tx(ui.studio.customize, lang)}</h4>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">{tx(ui.studio.customizeHint, lang)}</p>
            <div className="mt-4 space-y-3.5">
              {item.remixVariables.map(v => {
                const id = `studio-${item.id}-${v.key}`
                const invalid = showMissing && missing.includes(v.key)
                return (
                  <div key={id} className="min-w-0">
                    <label htmlFor={id} className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 text-[13px] font-medium text-ink">
                      {v.label[lang] ?? v.label.en}
                      {invalid && (
                        <span id={`${id}-err`} className="inline-flex items-center gap-1 text-[12px] font-semibold text-ink">
                          <AlertCircle size={13} strokeWidth={2.25} aria-hidden="true" />
                          {tx(ui.studio.required, lang)}
                        </span>
                      )}
                    </label>
                    <input
                      id={id}
                      type="text"
                      value={vars[v.key] ?? ''}
                      aria-invalid={invalid || undefined}
                      aria-describedby={invalid ? `${id}-err` : undefined}
                      onChange={e => handleChange(v.key, e.target.value)}
                      spellCheck={false}
                      className={`h-12 w-full rounded-xl border bg-card px-4 text-base text-ink outline-none transition-[border-color,box-shadow] focus:ring-4 md:h-11 md:text-[15px] ${
                        invalid
                          ? 'border-ink ring-1 ring-ink focus:ring-4 focus:ring-ink/15'
                          : 'border-line/[0.12] hover:border-line/20 focus:border-accent focus:ring-accent/25'
                      }`}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* ── Right: compiled prompt / live output console ── */}
        <div className="flex min-w-0 flex-col rounded-[16px] bg-card p-5 shadow-[var(--card-shadow)] md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">
              {tx(view === 'prompt' ? ui.studio.promptTitle : ui.studio.outputTitle, lang)}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label={tx(ui.studio.viewLabel, lang)} className="surface-well flex rounded-full p-[3px]">
                {(['prompt', 'output'] as const).map(v => {
                  const on = view === v
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setView(v)}
                      className={`relative flex min-h-10 cursor-pointer items-center whitespace-nowrap rounded-full px-3.5 text-[12.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                        on ? 'text-ink' : 'text-ink-2 hover:text-ink'
                      }`}
                    >
                      {on && (
                        <motion.span
                          layoutId={reduce ? undefined : 'studio-console-view'}
                          className="surface-thumb absolute inset-0 rounded-full"
                          transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
                        />
                      )}
                      <span className="relative z-10">{tx(v === 'prompt' ? ui.studio.viewPrompt : ui.studio.viewOutput, lang)}</span>
                    </button>
                  )
                })}
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium tabular-nums ${
                  dirty
                    ? 'bg-studio text-ink'
                    : done
                      ? 'bg-studio text-ink'
                      : 'bg-studio text-ink-2'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${dirty ? 'bg-quiet' : done ? 'bg-ink' : running ? 'bg-accent' : 'bg-quiet'} ${running && !reduce ? 'animate-pulse' : ''}`}
                  aria-hidden="true"
                />
                {tx(statusLabel, lang)}
                {done && !dirty && run && <span>· {fill(tx(ui.studio.compiledIn, lang), { ms: msText })}</span>}
              </span>
            </div>
          </div>
          <p className="sr-only" aria-live="polite">
            {running
              ? tx(ui.studio.announceRunning, lang)
              : dirty
                ? tx(ui.studio.dirtyNote, lang)
                : done
                  ? tx(ui.studio.announceDone, lang)
                  : ''}
          </p>

          <div
            className={`soft-scroll mt-4 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain rounded-xl bg-studio/60 p-4 [overflow-wrap:anywhere] ${
              view === 'prompt' ? 'max-h-[220px] whitespace-pre-wrap text-[14px] leading-[1.7] text-ink' : 'min-h-[220px] max-h-[380px]'
            }`}
          >
            <AnimatePresence mode="wait" initial={false}>
              {view === 'prompt' ? (
                <motion.div
                  key={`prompt-${item.id}-${lang}`}
                  className="min-w-0"
                  initial={reduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                >
                  <PromptView template={template} vars={vars} />
                </motion.div>
              ) : (
                <motion.div
                  key={`output-${item.id}-${lang}`}
                  className="h-full min-w-0"
                  initial={reduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                >
                  <LiveOutput
                    item={item}
                    lang={lang}
                    locale={locale}
                    phase={shownPhase}
                    lit={lit}
                    details={stepDetails}
                    run={runMatches ? run : null}
                    dirty={dirty}
                    msText={msText}
                    reduce={reduce}
                    onOpenRemix={() => onOpenRemix(item, itemEdits)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-end">
            <MagneticButton
              type="button"
              data-studio-run
              onClick={runSim}
              disabled={running}
              aria-busy={running || undefined}
              className="btn-hardware inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-progress sm:mr-auto"
            >
              {running ? (
                <Loader2 size={15} className={reduce ? '' : 'animate-spin'} aria-hidden="true" />
              ) : phase === 'done' ? (
                <RotateCcw size={15} aria-hidden="true" />
              ) : (
                <Play size={14} aria-hidden="true" />
              )}
              <span>{tx(runLabel, lang)}</span>
            </MagneticButton>
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                copied
                  ? 'border-line/[0.12] bg-studio text-ink'
                  : 'border-line/[0.10] bg-card text-ink hover:bg-studio'
              }`}
            >
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              <span aria-live="polite">{copied ? tx(ui.studio.copied, lang) : tx(ui.studio.copy, lang)}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenRemix(item, itemEdits)}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-line/[0.10] bg-card px-5 text-sm font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {tx(ui.studio.openRemix, lang)}
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            key="studio-toast"
            role="status"
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: 16 }}
            transition={{ duration: 0.25 }}
            className="toast-pos fixed left-1/2 z-[65] w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-center text-sm font-medium text-canvas shadow-[0_12px_32px_rgba(0,0,0,0.18)]"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ── Pipeline: 4 stages + progress bar with flowing sheen ─────────── */

function Pipeline({
  phase,
  lit,
  details,
  itemId,
  reduce,
}: {
  phase: SimPhase
  lit: number
  details: string[]
  itemId: string
  reduce: boolean
}) {
  const { lang } = useLang()
  const sim = phase !== 'idle'
  const step = sim ? lit - 1 : -1
  const pct = phase === 'done' ? 100 : sim ? Math.max(lit - 0.5, 0) * 25 : 0

  return (
    <div className="mt-4 md:mt-5">
      <div
        role="progressbar"
        aria-label={tx(ui.studio.progress, lang)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        className="relative mb-3 h-1.5 overflow-hidden rounded-full bg-line/[0.06]"
      >
        <motion.div
          className={`h-full rounded-full bg-ink ${phase === 'running' && !reduce ? 'sheen-flow' : ''}`}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={reduce ? { duration: 0 } : { duration: 0.42, ease: [0.4, 0, 0.2, 1] }}
        />
      </div>
      <ol aria-label={tx(ui.studio.pipelineLabel, lang)} className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {ui.studio.steps.map((s, i) => {
          const isCurrent = phase === 'running' && i === step
          const done = sim && i <= step
          const checked = sim && (phase === 'done' || i < step)
          return (
            <motion.li
              key={`${itemId}-${i}`}
              animate={isCurrent && !reduce ? { scale: [1, 1.035, 1] } : { scale: 1 }}
              transition={{ type: 'tween', duration: 0.32, ease: 'easeInOut', times: [0, 0.5, 1] }}
              className={`relative min-w-0 rounded-2xl border bg-card px-4 py-3 shadow-[0_2px_12px_rgba(0,0,0,0.04)] transition-[border-color,box-shadow] duration-300 ${
                isCurrent ? 'border-line/[0.22]' : 'border-line/[0.06]'
              }`}
            >
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span className={`min-w-0 text-[12px] font-medium ${done ? 'text-ink' : 'text-ink-2'}`}>
                  {tx(ui.studio.step, lang)} {i + 1}
                  <span className="sr-only">
                    {' · '}
                    {tx(checked ? ui.studio.stepDone : isCurrent ? ui.studio.stepActive : ui.studio.stepPending, lang)}
                  </span>
                </span>
                {checked ? (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-ink text-canvas" aria-hidden="true">
                    <Check size={10} strokeWidth={3} />
                  </span>
                ) : isCurrent ? (
                  <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                    {!reduce && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />}
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
                  </span>
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-line/15" aria-hidden="true" />
                )}
              </div>
              <div className="mt-1 min-w-0 text-[14.5px] font-semibold leading-snug tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">
                {tx(s, lang)}
              </div>
              <div className="mt-0.5 truncate font-mono text-[11px] text-ink-2" title={details[i]}>
                {details[i]}
              </div>
            </motion.li>
          )
        })}
      </ol>
    </div>
  )
}

/* ── Structured live output ──────────────────────────────────────── */

const rowIn = {
  initial: { opacity: 0, y: 10, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
}

function LiveOutput({
  item,
  lang,
  locale,
  phase,
  lit,
  details,
  run,
  dirty,
  msText,
  reduce,
  onOpenRemix,
}: {
  item: LiveItem
  lang: Lang
  locale: string
  phase: SimPhase
  lit: number
  details: string[]
  run: RunSnapshot | null
  dirty: boolean
  msText: string
  reduce: boolean
  onOpenRemix: () => void
}) {
  if (phase === 'idle' || !run) {
    return (
      <div className="flex h-full min-h-[188px] min-w-0 flex-col items-center justify-center gap-3 px-4 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-card shadow-[0_2px_12px_rgba(0,0,0,0.05)] ring-1 ring-line/[0.06]">
          <Sparkles size={18} className="text-quiet" aria-hidden="true" />
        </span>
        <p className="max-w-[34ch] text-pretty text-[14px] leading-relaxed text-ink-2">{tx(ui.studio.outputEmpty, lang)}</p>
      </div>
    )
  }

  if (phase === 'running') {
    return (
      <ul className="min-w-0 space-y-2.5 font-mono text-[12.5px] text-ink-2" aria-hidden="true">
        {ui.studio.steps.slice(0, Math.max(lit, 1)).map((s, i) => (
          <motion.li
            key={i}
            {...(reduce ? {} : rowIn)}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="flex min-w-0 items-center gap-2"
          >
            {i < lit - 1 ? (
              <Check size={12} className="shrink-0 text-ink" />
            ) : (
              <Loader2 size={12} className={`shrink-0 text-ink-2 ${reduce ? '' : 'animate-spin'}`} />
            )}
            <span className="shrink-0 text-ink">{tx(s, lang)}</span>
            <span className="truncate">· {details[i]}</span>
          </motion.li>
        ))}
      </ul>
    )
  }

  const anim = (delay: number) =>
    reduce ? {} : { ...rowIn, transition: { type: 'spring' as const, stiffness: 260, damping: 24, delay } }

  return (
    <div className="min-w-0 space-y-4">
      {dirty && (
        <p className="surface-well flex items-start gap-2 rounded-lg px-3 py-2 text-[12.5px] leading-relaxed text-ink-2">
          <Info size={14} className="mt-[3px] shrink-0 text-ink" aria-hidden="true" />
          <span>{tx(ui.studio.dirtyNote, lang)}</span>
        </p>
      )}
      <motion.section {...anim(0)} className="min-w-0">
        <h4 className="flex flex-wrap items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2">
          {tx(ui.studio.promptTitle, lang)}
          <span className="font-mono text-[10.5px] font-medium normal-case tracking-normal tabular-nums">
            {fill(tx(ui.studio.compiledInLong, lang), { ms: msText })}
          </span>
        </h4>
        <div className="mt-1.5 whitespace-pre-wrap rounded-lg bg-card p-3 text-[13.5px] leading-[1.7] text-ink ring-1 ring-line/[0.05]">
          {run.compiled}
        </div>
      </motion.section>

      <motion.section {...anim(0.08)} className="min-w-0">
        <h4 className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2">
          {tx(ui.studio.deliverable, lang)}
          <span className="surface-well rounded-full px-2 py-0.5 font-mono text-[10.5px] normal-case tracking-normal text-ink-2">
            SKILL.md
          </span>
        </h4>
        <pre className="soft-scroll mt-1.5 max-h-[180px] overflow-auto whitespace-pre-wrap rounded-lg bg-[#1D1D1F] p-3 font-mono text-[12px] leading-[1.65] text-white/85 dark:bg-[#05060A] dark:ring-1 dark:ring-white/[0.08] [overflow-wrap:anywhere]">
          {run.skill}
        </pre>
      </motion.section>

      <motion.section {...anim(0.16)} className="min-w-0">
        <h4 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2">{tx(ui.studio.signalFacts, lang)}</h4>
        <dl className="mt-1.5 grid grid-cols-2 gap-2 text-[12.5px] sm:grid-cols-4">
          {[
            [tx(ui.drawer.source, lang), item.source],
            [tx(ui.studio.heat, lang), `${formatMetric(item)} · ${item.heatScore}`],
            [tx(ui.studio.published, lang), formatDate(item.publishedAt, locale)],
            [tx(ui.studio.fetched, lang), formatDate(item.fetchedAt, locale)],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0 rounded-lg bg-card px-2.5 py-2 ring-1 ring-line/[0.05]">
              <dt className="text-[11px] text-ink-2">{k}</dt>
              <dd className="truncate font-medium tabular-nums text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        {item.tags.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {item.tags.slice(0, 6).map(t => (
              <li key={t} className="rounded-full bg-card px-2 py-0.5 font-mono text-[11px] text-ink-2 ring-1 ring-line/[0.06]">
                #{t}
              </li>
            ))}
          </ul>
        )}
      </motion.section>

      <motion.div {...anim(0.24)}>
        <button
          type="button"
          onClick={onOpenRemix}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-line/[0.10] bg-card px-4 text-[13px] font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {tx(ui.studio.openRemix, lang)}
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </motion.div>
    </div>
  )
}
