import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Play } from 'lucide-react'
import { useLang, tx, ui, langTagMap } from '../i18n'
import { byHeat, pickStudioItems, formatDate } from '../data'
import type { LiveData, LiveItem } from '../data'
import { MagneticBackdrop } from './MagneticBackdrop'
import { MagneticButton } from './MagneticButton'
import { HeroPoster } from './HeroPoster'
import { HorizonLockup } from './HorizonLockup'
import { useTheme } from '../theme'
import { usePointerGlow } from './RaycastGlow'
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
  const { theme } = useTheme()
  const night = theme === 'dark'
  const reduce = useReducedMotion() ?? false
  const [mode, setMode] = useState<Mode>('studio')
  const [runNonce, setRunNonce] = useState(0)
  const [tourNonce, setTourNonce] = useState(0)
  const [phase, setPhase] = useState<SimPhase>('idle')
  const stageRef = useRef<HTMLDivElement>(null)
  const { onPointerMove: onStageGlow } = usePointerGlow()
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

  // Museum-poster caption: telemetry + value proposition · hardware CTAs (shared by both editions).
  const caption = (
    <div className={`mx-auto flex flex-col items-center gap-4 text-center lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:text-left ${night ? 'bh-plate w-full' : 'mt-4 sm:mt-5 lg:px-1'}`}>
      <motion.div {...enter(reduce, 0.1)} className="min-w-0">
        {/* Phones: proportional sans + tabular figures — monospace advance widths made
            every space and CJK fallback glyph read as letter-spaced at 390px. */}
        <p className={`${night ? 'bh-plate-tel ' : ''}flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 font-sans text-[12.5px] tracking-normal tabular-nums text-meta sm:gap-x-2 sm:font-mono sm:text-[12px] sm:tracking-[0.01em] lg:justify-start`}>
          <span className="inline-flex items-center gap-x-1.5 whitespace-nowrap sm:gap-x-2">
            <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
              {!reduce && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-50" />}
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
            </span>
            <span>{telemetry}</span>
          </span>
          <span className="inline-flex items-center gap-x-1.5 whitespace-nowrap sm:gap-x-2">
            <span aria-hidden="true">·</span>
            <time dateTime={data.generatedAt} title={snapshotFull}>
              {snapshot}
            </time>
          </span>
        </p>
        <p className={`${night ? 'bh-plate-sub ' : ''}mt-1.5 max-w-[40rem] text-pretty break-keep text-[16px] font-medium leading-snug tracking-[-0.01em] text-ink md:text-[17px]`}>
          {tx(ui.hero.subheadline, lang)}
        </p>
      </motion.div>

      <motion.div
        {...enter(reduce, 0.18)}
        className={`flex w-full shrink-0 items-center justify-center gap-2 sm:w-auto sm:flex-row sm:gap-3 ${night ? 'bh-plate-ctas flex-row flex-wrap sm:flex-nowrap' : 'flex-col'}`}
      >
        <MagneticButton
          type="button"
          onClick={runLive}
          disabled={!canRun}
          aria-disabled={!canRun || undefined}
          title={canRun ? undefined : tx(ui.studio.empty, lang)}
          className={`btn-hardware btn-shimmer inline-flex min-h-[46px] cursor-pointer ${night ? 'bh-cta w-auto whitespace-nowrap' : 'w-full max-w-[280px]'} items-center justify-center gap-2 rounded-full px-7 text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto`}
        >
          <Play size={14} aria-hidden="true" className="fill-current" />
          {tx(ui.hero.ctaPrimary, lang)}
        </MagneticButton>
        <MagneticButton
          type="button"
          onClick={playDemo}
          className={`group/ghost inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[15px] font-medium text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent${night ? ' bh-cta bh-cta-ghost whitespace-nowrap' : ''}`}
        >
          {tx(ui.hero.ctaSecondary, lang)}
          <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-200 group-hover/ghost:translate-x-0.5" />
        </MagneticButton>
      </motion.div>
    </div>
  )

  return (
    <section id="top" aria-labelledby="hero-title" className="relative isolate overflow-x-clip pt-[7.75rem] pb-16 md:pt-24 md:pb-24">
      {/* Day: studio dome + dot field. Night: the fixed black hole canvas is the backdrop. */}
      {!night && <MagneticBackdrop />}

      {/* Clean, crawlable title — the poster / lockup carries the visual RUN / PLAY headline. */}
      <h1 id="hero-title" className="sr-only">
        RunPlay — {tx(ui.hero.headline, lang)}
      </h1>

      {night ? (
        /* ── Night: split-frame RUN / PLAY flanking the (unobstructed) black hole ── */
        /* Glide track: the hero pins (sticky) while RUN / PLAY part over 0 → 12% of
           the page; the spacer's height (--bh-glide) is solved by HorizonLockup and
           is 0 under reduced motion. */
        <div className="bh-hero-track">
          <div className="bh-hero mx-auto flex max-w-[1240px] flex-col px-4 sm:px-6">
            <motion.div {...enter(reduce, 0)} className="relative flex-1">
              <HorizonLockup count={data.totalItems} />
            </motion.div>
            {caption}
          </div>
          <div aria-hidden="true" className="bh-hero-glide" />
        </div>
      ) : (
        /* ── Day: editorial depth-masked RUN / PLAY poster ─────────────── */
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
          <motion.div {...enter(reduce, 0)}>
            <HeroPoster alt={tx(ui.hero.posterAltDay, lang)} />
          </motion.div>
          {caption}
        </div>
      )}

      <div className="px-4 md:px-6">
      {/* ── Unified Dual-Mode Flagship Stage ─────────────────────── */}
      {/* Stationary, unclipped host: measures the pointer, holds --mx/--my (inherited
          by the stage's glow edge) and paints the outer ambient halo. */}
      <div onPointerMove={onStageGlow} className="rc-halo mx-auto mt-12 max-w-[1200px] md:mt-16">
      <motion.div
        ref={stageRef}
        id="studio"
        data-anchor
        role="region"
        aria-label={tx(ui.stage.label, lang)}
        {...enter(reduce, 0.3)}
        data-running={phase === 'running'}
        className="surface-stage stage-live rc-glow rc-glow-frame relative overflow-hidden rounded-[22px]"
      >
        {/* Night: translucent obsidian glass as a layer (not on the stage itself, so the
            studio's position: fixed toast keeps the viewport as its containing block). */}
        <span aria-hidden="true" className="bh-stage-glass" />
        {/* Window chrome: monochrome dots · title · segmented switcher */}
        <div className="bh-stage-chrome flex flex-col gap-2.5 border-b border-line/[0.06] bg-card/70 px-3 py-2.5 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex shrink-0 items-center gap-[7px]" aria-hidden="true">
              <span className="h-[11px] w-[11px] rounded-full bg-[#E4E4E7] shadow-[inset_0_0_0_0.5px_rgba(15,15,17,0.12)] dark:bg-white/[0.12] dark:shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.14)]" />
              <span className="h-[11px] w-[11px] rounded-full bg-[#E4E4E7] shadow-[inset_0_0_0_0.5px_rgba(15,15,17,0.12)] dark:bg-white/[0.12] dark:shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.14)]" />
              <span className="h-[11px] w-[11px] rounded-full bg-[#E4E4E7] shadow-[inset_0_0_0_0.5px_rgba(15,15,17,0.12)] dark:bg-white/[0.12] dark:shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.14)]" />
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
      </div>
      </div>
    </section>
  )
}
