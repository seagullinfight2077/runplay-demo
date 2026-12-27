import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Play } from 'lucide-react'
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
  const snapshot = tx(ui.hero.snapshot, lang).replace('{d}', formatDate(data.generatedAt, langTagMap[lang]))
  const snapshotFull = formatDate(data.generatedAt, langTagMap[lang], true)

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

  const tabs: { mode: Mode; label: typeof ui.stage.tabStudio }[] = [
    { mode: 'studio', label: ui.stage.tabStudio },
    { mode: 'radar', label: ui.stage.tabRadar },
  ]

  return (
    <section id="top" className="relative isolate px-4 pt-32 pb-16 md:px-6 md:pt-[7.5rem] md:pb-24">
      <MagneticBackdrop />

      <div className="relative mx-auto max-w-4xl text-center">
        {/* Whisper telemetry — derived from the real snapshot */}
        <motion.p
          {...enter(reduce, 0)}
          className="mb-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[13px] text-meta"
        >
          <span>{telemetry}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={data.generatedAt} title={snapshotFull}>
            {snapshot}
          </time>
        </motion.p>

        <KineticHeadline />

        <motion.p
          {...enter(reduce, 0.12)}
          className="mx-auto mt-5 max-w-[38rem] text-pretty break-keep md:max-w-[46rem] text-[16px] leading-relaxed text-ink-2 md:text-[17px]"
        >
          {tx(ui.hero.subheadline, lang)}
        </motion.p>

        <motion.div
          {...enter(reduce, 0.2)}
          className="mt-7 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-4"
        >
          <MagneticButton
            type="button"
            onClick={runLive}
            disabled={!canRun}
            aria-disabled={!canRun || undefined}
            title={canRun ? undefined : tx(ui.studio.empty, lang)}
            className="btn-hardware inline-flex min-h-[46px] w-full max-w-[280px] cursor-pointer items-center justify-center gap-2 rounded-full px-7 text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <Play size={14} aria-hidden="true" />
            {tx(ui.hero.ctaPrimary, lang)}
          </MagneticButton>
          <MagneticButton
            type="button"
            onClick={playDemo}
            className="group/ghost inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[15px] font-medium text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {tx(ui.hero.ctaSecondary, lang)}
            <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-200 group-hover/ghost:translate-x-0.5" />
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
        className="surface-stage stage-live relative mx-auto mt-10 max-w-[1200px] overflow-hidden rounded-[22px] md:mt-12"
      >
        {/* Window chrome: monochrome dots · title · segmented switcher */}
        <div className="flex flex-col gap-2.5 border-b border-[rgba(15,15,17,0.06)] bg-white/70 px-3 py-2.5 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex shrink-0 items-center gap-[7px]" aria-hidden="true">
              <span className="h-[11px] w-[11px] rounded-full bg-[#E4E4E7] shadow-[inset_0_0_0_0.5px_rgba(15,15,17,0.12)]" />
              <span className="h-[11px] w-[11px] rounded-full bg-[#E4E4E7] shadow-[inset_0_0_0_0.5px_rgba(15,15,17,0.12)]" />
              <span className="h-[11px] w-[11px] rounded-full bg-[#E4E4E7] shadow-[inset_0_0_0_0.5px_rgba(15,15,17,0.12)]" />
            </span>
            <span className="truncate text-[12px] font-medium text-meta">
              {tx(ui.stage.liveFrom, lang).replace('{s}', String(data.sources.length))}
            </span>
          </div>

          <div
            role="tablist"
            aria-label={tx(ui.stage.modeLabel, lang)}
            className="surface-well grid grid-cols-2 rounded-[10px] p-[3px] sm:inline-grid"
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
                  className={`relative flex min-h-[40px] min-w-0 cursor-pointer items-center justify-center rounded-[8px] sm:min-h-[34px] px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent sm:px-5 ${
                    on ? 'text-ink' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {on && (
                    <motion.span
                      layoutId={reduce ? undefined : 'stage-tab'}
                      className="surface-thumb absolute inset-0 rounded-[8px]"
                      transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
                    />
                  )}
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
          className="p-3 sm:p-5 md:p-6"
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
          className="p-4 sm:p-6 md:p-8"
        >
          <PulseRadar items={top24} data={data} tourNonce={tourNonce} onSelectItem={onOpenRemix} />
        </div>
      </motion.div>
    </section>
  )
}
