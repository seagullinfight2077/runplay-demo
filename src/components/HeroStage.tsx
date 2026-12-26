import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Play } from 'lucide-react'
import { useLang, tx, ui, langTagMap } from '../i18n'
import { byHeat, pickStudioItems, formatDate } from '../data'
import type { LiveData, LiveItem } from '../data'
import { MagneticBackdrop } from './MagneticBackdrop'
import { MagneticButton } from './MagneticButton'
import { KineticHeadline } from './KineticHeadline'
import { LiveSimulator, type SimPhase } from './LiveSimulator'
import { PulseRadar } from './PulseRadar'

type Mode = 'studio' | 'radar'
const MODES: Mode[] = ['studio', 'radar']

const enter = (reduce: boolean, delay: number) =>
  reduce
    ? { initial: false as const }
    : {
        initial: { opacity: 0, y: 14 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const },
      }

export function HeroStage({
  data,
  studioNonce = 0,
  onOpenRemix,
}: {
  data: LiveData
  /** Increment to switch the stage back to Live Studio (e.g. from the Nav "Studio" link). */
  studioNonce?: number
  onOpenRemix: (item: LiveItem, overrides?: Record<string, string>) => void
}) {
  const { lang } = useLang()
  const reduce = useReducedMotion() ?? false
  const [mode, setMode] = useState<Mode>('studio')
  const [runNonce, setRunNonce] = useState(0)
  const [tourNonce, setTourNonce] = useState(0)
  const [phase, setPhase] = useState<SimPhase>('idle')
  const stageRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Record<Mode, HTMLButtonElement | null>>({ studio: null, radar: null })

  const studioItems = useMemo(() => pickStudioItems(data.items), [data.items])
  const top24 = useMemo(() => byHeat(data.items).slice(0, 24), [data.items])
  const canRun = studioItems.length > 0

  const lastStudioNonce = useRef(studioNonce)
  useEffect(() => {
    if (studioNonce === lastStudioNonce.current) return
    lastStudioNonce.current = studioNonce
    setMode('studio')
  }, [studioNonce])

  const telemetry = tx(ui.hero.telemetry, lang)
    .replace('{n}', String(data.totalItems))
    .replace('{s}', String(data.sources.length))
  const snapshot = tx(ui.hero.snapshot, lang).replace('{d}', formatDate(data.generatedAt, langTagMap[lang], true))

  const focusStage = useCallback(
    (m: Mode) => {
      stageRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
      tabRefs.current[m]?.focus({ preventScroll: true })
    },
    [reduce],
  )

  const runLive = () => {
    if (!canRun) return
    setMode('studio')
    setRunNonce(n => n + 1)
    focusStage('studio')
  }

  const playDemo = () => {
    setMode('radar')
    setTourNonce(n => n + 1)
    focusStage('radar')
  }

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, m: Mode) => {
    const idx = MODES.indexOf(m)
    let next: Mode
    switch (e.key) {
      case 'ArrowRight':
        next = MODES[(idx + 1) % MODES.length]
        break
      case 'ArrowLeft':
        next = MODES[(idx - 1 + MODES.length) % MODES.length]
        break
      case 'Home':
        next = MODES[0]
        break
      case 'End':
        next = MODES[MODES.length - 1]
        break
      default:
        return
    }
    e.preventDefault()
    setMode(next)
    tabRefs.current[next]?.focus()
  }

  const tabs: { mode: Mode; icon: string; label: typeof ui.stage.tabStudio }[] = [
    { mode: 'studio', icon: '⚡', label: ui.stage.tabStudio },
    { mode: 'radar', icon: '📡', label: ui.stage.tabRadar },
  ]

  return (
    <section id="top" className="relative isolate px-4 pt-32 pb-12 md:px-6 md:pt-28 md:pb-16">
      <MagneticBackdrop />

      <div className="relative mx-auto max-w-4xl text-center">
        {/* Real telemetry pill */}
        <motion.p
          {...enter(reduce, 0)}
          className="mb-6 inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-2xl border border-black/[0.08] bg-white/70 px-3.5 py-1.5 font-mono text-[11px] font-medium tracking-wide text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,113,227,0.25)] backdrop-blur-md sm:rounded-full sm:text-[12px]"
        >
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            {!reduce && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-60" />}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-br from-accent to-[#10B981]" />
          </span>
          <span className="min-w-0">{telemetry}</span>
          <span className="hidden text-ink-2 sm:inline" aria-hidden="true">·</span>
          <span className="min-w-0 text-ink-2">{snapshot}</span>
        </motion.p>

        <KineticHeadline />

        <motion.p
          {...enter(reduce, 0.12)}
          className="mx-auto mt-5 max-w-[40rem] text-pretty text-[17px] leading-relaxed text-ink-2 md:text-lg md:leading-relaxed"
        >
          {tx(ui.hero.subheadline, lang)}
        </motion.p>

        <motion.div
          {...enter(reduce, 0.2)}
          className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"
        >
          <MagneticButton
            type="button"
            onClick={runLive}
            disabled={!canRun}
            aria-disabled={!canRun || undefined}
            title={canRun ? undefined : tx(ui.studio.empty, lang)}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-7 text-[15px] font-medium text-white transition-colors hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play size={14} aria-hidden="true" />
            {tx(ui.hero.ctaPrimary, lang)}
          </MagneticButton>
          <MagneticButton
            type="button"
            onClick={playDemo}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1 rounded-full border border-black/[0.12] bg-white/80 px-7 text-[15px] font-medium text-ink backdrop-blur transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {tx(ui.hero.ctaSecondary, lang)}
          </MagneticButton>
        </motion.div>
      </div>

      {/* ── Unified Dual-Mode Flagship Stage ─────────────────────── */}
      <motion.div
        ref={stageRef}
        id="studio"
        data-anchor
        role="region"
        aria-label={tx(ui.stage.label, lang)}
        {...enter(reduce, 0.3)}
        data-running={phase === 'running'}
        className="border-beam relative mx-auto mt-12 max-w-[1200px] rounded-[28px] border border-black/[0.06] bg-studio p-3 sm:p-5 md:mt-14 md:p-7"
      >
        {/* Top bar: live label + Apple-style segmented switcher */}
        <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              {!reduce && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-50" />}
              <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
            </span>
            <span className="truncate text-[13px] font-medium text-ink-2">
              {tx(ui.stage.liveFrom, lang).replace('{s}', String(data.sources.length))}
            </span>
          </div>

          <div
            role="tablist"
            aria-label={tx(ui.stage.modeLabel, lang)}
            className="grid grid-cols-2 rounded-full bg-black/[0.05] p-1 sm:inline-grid"
          >
            {tabs.map(t => {
              const on = mode === t.mode
              return (
                <button
                  key={t.mode}
                  ref={el => {
                    tabRefs.current[t.mode] = el
                  }}
                  id={`stage-tab-${t.mode}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={`stage-panel-${t.mode}`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => setMode(t.mode)}
                  onKeyDown={e => onTabKey(e, t.mode)}
                  className={`relative flex min-h-[44px] min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent sm:px-5 sm:text-[14px] ${
                    on ? 'text-ink' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {on && (
                    <motion.span
                      layoutId={reduce ? undefined : 'stage-tab'}
                      className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.05]"
                      transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
                    />
                  )}
                  <span aria-hidden="true" className="relative z-10">
                    {t.icon}
                  </span>
                  <span className="relative z-10 truncate">{tx(t.label, lang)}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div
          id="stage-panel-studio"
          role="tabpanel"
          aria-labelledby="stage-tab-studio"
          hidden={mode !== 'studio'}
          className="mt-4 md:mt-5"
        >
          <LiveSimulator
            items={studioItems}
            runNonce={runNonce}
            onOpenRemix={onOpenRemix}
            onPhaseChange={setPhase}
          />
        </div>
        <div
          id="stage-panel-radar"
          role="tabpanel"
          aria-labelledby="stage-tab-radar"
          hidden={mode !== 'radar'}
          className="mt-4 rounded-[20px] border border-black/[0.06] bg-white/70 p-4 sm:p-6 md:mt-5 md:p-8"
        >
          <PulseRadar items={top24} data={data} tourNonce={tourNonce} onSelectItem={onOpenRemix} />
        </div>
      </motion.div>
    </section>
  )
}
