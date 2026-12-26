import { useState, useMemo, useCallback } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import {
  sourceColors,
  localTitle,
  localSummary,
  formatMetric,
  isValidUrl,
} from '../data'
import type { LiveItem, LiveData, Source } from '../data'

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

interface NodePos {
  item: LiveItem
  x: number
  y: number
  size: number
}

function computeNodes(items: LiveItem[]): NodePos[] {
  return items.map((item, i) => {
    const angle = GOLDEN_ANGLE * i - Math.PI / 2
    const t = i / Math.max(items.length - 1, 1)
    const dist = 0.18 + t * 0.72
    const heatNorm = item.heatScore / 100
    const size = 8 + heatNorm * 10
    return {
      item,
      x: 50 + Math.cos(angle) * dist * 46,
      y: 50 + Math.sin(angle) * dist * 46,
      size,
    }
  })
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'shortOffset',
    }).format(d)
  } catch {
    return iso.slice(0, 16)
  }
}

const entrance = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
}

export function PulseRadarHero({
  items,
  data,
  onSelectItem,
}: {
  items: LiveItem[]
  data: LiveData
  onSelectItem: (item: LiveItem) => void
}) {
  const { lang } = useLang()
  const reduce = useReducedMotion() ?? false
  const [spotIdx, setSpotIdx] = useState(0)

  const nodes = useMemo(() => computeNodes(items), [items])
  const spotItem = items[spotIdx] ?? items[0]

  const sourceCount = data.sources.length

  const telemetryText = tx(ui.hero.telemetry, lang)
    .replace('{n}', String(data.totalItems))
    .replace('{s}', String(sourceCount))
    .replace('{d}', formatDate(data.generatedAt))

  const cycleSpot = useCallback(() => {
    setSpotIdx(i => (i + 1) % items.length)
  }, [items.length])

  return (
    <section
      id="radar"
      className="relative isolate overflow-hidden bg-white px-4 pt-28 pb-12 md:px-6 md:pt-32 md:pb-16"
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
          {/* ── Left: editorial ──────────────────────── */}
          <div className="max-w-[380px]l">
            <motion.p
              {...entrance}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="mb-6 inline-flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-black/[0.08] bg-white/70 px-3.5 py-1.5 font-mono text-[11px] font-medium tracking-wide text-ink-2 shadow-[0_1px_2px_rgba(0,0,0,0.04)] backdrop-blur-md sm:rounded-full sm:text-[12px]"
            >
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" />
              </span>
              <span className="min-w-0">{telemetryText}</span>
            </motion.p>

            <motion.h1
              {...entrance}
              transition={{ duration: 0.7, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="display-1 text-balance text-ink"
            >
              {tx(ui.hero.headline, lang)}
            </motion.h1>

            <motion.p
              {...entrance}
              transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="mt-5 max-w-[36rem] text-pretty text-[17px] leading-relaxed text-ink-2 md:text-lg md:leading-relaxed"
            >
              {tx(ui.hero.subheadline, lang)}
            </motion.p>

            <motion.div
              {...entrance}
              transition={{ duration: 0.7, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center"
            >
              <button
                type="button"
                onClick={() => onSelectItem(spotItem)}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-accent px-7 text-[15px] font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {tx(ui.hero.ctaPrimary, lang)}
              </button>
              <button
                type="button"
                onClick={cycleSpot}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1 rounded-full border border-black/[0.12] bg-white px-7 text-[15px] font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {tx(ui.hero.ctaSecondary, lang)}
              </button>
            </motion.div>
          </div>

          {/* ── Right: radar ────────────────────────── */}
          <motion.div
            {...entrance}
            transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center"
          >
            <div className="relative mx-auto w-full max-w-[360px] lg:max-w-[480px]">
              <div className="relative aspect-square w-full">
                {/* SVG decoration */}
                <svg
                  viewBox="0 0 100 100"
                  className="absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(0,0,0,0.06)" strokeWidth="0.25" />
                  <circle cx="50" cy="50" r="33" fill="none" stroke="rgba(0,0,0,0.05)" strokeWidth="0.2" />
                  <circle cx="50" cy="50" r="21" fill="none" stroke="rgba(0,0,0,0.04)" strokeWidth="0.2" />
                  <circle cx="50" cy="50" r="9" fill="none" stroke="rgba(0,0,0,0.03)" strokeWidth="0.15" />
                  {/* Crosshair */}
                  <line x1="4" y1="50" x2="96" y2="50" stroke="rgba(0,0,0,0.04)" strokeWidth="0.15" />
                  <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(0,0,0,0.04)" strokeWidth="0.15" />
                  {/* Coordinate ticks */}
                  {[15, 25, 35, 65, 75, 85].map(t => (
                    <g key={`t-${t}`}>
                      <line x1={t} y1="49.4" x2={t} y2="50.6" stroke="rgba(0,0,0,0.06)" strokeWidth="0.15" />
                      <line x1="49.4" y1={t} x2="50.6" y2={t} stroke="rgba(0,0,0,0.06)" strokeWidth="0.15" />
                    </g>
                  ))}
                  {/* Sweep beam */}
                  {!reduce && (
                    <line
                      x1="50"
                      y1="50"
                      x2="50"
                      y2="5"
                      stroke="rgba(0,113,227,0.12)"
                      strokeWidth="0.3"
                      className="origin-center animate-[radar-sweep_8s_linear_infinite]"
                    />
                  )}
                </svg>

                {/* Nodes */}
                {nodes.map((n, i) => {
                  const active = i === spotIdx
                  const color = sourceColors[n.item.source]
                  return (
                    <button
                      key={n.item.id}
                      type="button"
                      onClick={() => onSelectItem(n.item)}
                      onPointerEnter={() => setSpotIdx(i)}
                      onFocus={() => setSpotIdx(i)}
                      aria-label={localTitle(n.item, lang)}
                      className="absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      style={{
                        left: `${n.x}%`,
                        top: `${n.y}%`,
                        width: Math.max(n.size, 28),
                        height: Math.max(n.size, 28),
                      }}
                    >
                      <span
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                        style={{ backgroundColor: color, width: n.size, height: n.size }}
                      />
                      {/* Pulse ring */}
                      {!reduce && (
                        <span
                          className={`absolute inset-[-4px] rounded-full transition-opacity duration-300 ${active ? 'opacity-100' : 'opacity-0'}`}
                          style={{
                            border: `1.5px solid ${color}`,
                            animation: active ? 'node-pulse 2s ease-in-out infinite' : 'none',
                          }}
                        />
                      )}
                      {/* Active ring */}
                      {active && (
                        <span
                          className="absolute inset-[-7px] rounded-full border border-black/[0.08]"
                          style={{
                            boxShadow: `0 0 0 2px ${color}22`,
                          }}
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Inspector card */}
            {spotItem && (
              <InspectorCard
                item={spotItem}
                onSelect={onSelectItem}
                reduce={reduce}
              />
            )}

            {/* Legend */}
            <div
              role="group"
              aria-label={tx(ui.hero.legendLabel, lang)}
              className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
            >
              {data.sources.map(s => {
                const color = sourceColors[s.name as Source] ?? '#6E6E73'
                return (
                  <span
                    key={s.name}
                    className="inline-flex items-center gap-1.5 text-[12px] text-ink-2"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    {s.name}
                    <span className="font-mono text-[11px] tabular-nums text-ink-2/70">
                      {s.finalCount}
                    </span>
                  </span>
                )
              })}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

function InspectorCard({
  item,
  onSelect,
  reduce,
}: {
  item: LiveItem
  onSelect: (item: LiveItem) => void
  reduce: boolean
}) {
  const { lang } = useLang()
  const color = sourceColors[item.source]
  const metric = formatMetric(item)
  const title = localTitle(item, lang)
  const summary = localSummary(item, lang)
  const validUrl = isValidUrl(item.url)

  const content = (
    <div className="flex min-w-0 flex-col gap-3">
      {/* Top meta row */}
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium text-white"
          style={{ backgroundColor: color }}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-white/60" aria-hidden="true" />
          {item.source}
        </span>
        <span className="rounded-full bg-[rgba(0,113,227,0.08)] px-2.5 py-1 font-mono text-[12px] font-medium tabular-nums text-accent-ink">
          {metric}
        </span>
        <span className="rounded-full bg-studio px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums text-ink-2">
          HEAT {item.heatScore}
        </span>
      </div>

      {/* Title */}
      <h3 className="text-balance text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink md:text-lg">
        {title}
      </h3>

      {/* Summary (truncated) */}
      <p className="line-clamp-2 text-[14px] leading-relaxed text-ink-2">
        {summary}
      </p>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onSelect(item)}
          className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-accent px-5 text-[13px] font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {tx(ui.hero.runPlaybook, lang)}
        </button>
        {validUrl && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-black/[0.1] px-4 text-[13px] font-medium text-ink-2 transition-colors hover:bg-studio hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {tx(ui.hero.openOriginal, lang)}
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  )

  if (reduce) {
    return (
      <div className="mt-5 w-full max-w-[480px] rounded-2xl border border-black/[0.06] bg-white/85 p-5 shadow-[0_8px_30px_-10px_rgba(0,0,0,0.08)] backdrop-blur-xl">
        {content}
      </div>
    )
  }

  return (
    <motion.div
      key={item.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="mt-5 w-full max-w-[480px] rounded-2xl border border-black/[0.06] bg-white/85 p-5 shadow-[0_8px_30px_-10px_rgba(0,0,0,0.08)] backdrop-blur-xl"
    >
      {content}
    </motion.div>
  )
}
