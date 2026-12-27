import { useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, Pause, Play } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import { localTitle, localSummary, formatMetric, isValidUrl } from '../data'
import type { LiveItem, LiveData } from '../data'
import { SourceLabel, HeatMeta } from './Meta'

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const TOUR_MS = 2600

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
    const size = 5 + (item.heatScore / 100) * 9
    return {
      item,
      x: 50 + Math.cos(angle) * dist * 46,
      y: 50 + Math.sin(angle) * dist * 46,
      size,
    }
  })
}

/**
 * Interactive 5-source orbital constellation of the top live signals.
 * Nodes use a roving tabindex (arrow keys / Home / End); hover, focus, or click
 * selects a node and updates the intelligence card. The optional tour cycles
 * nodes and pauses while hovered, off-screen, or when the tab is hidden.
 */
export function PulseRadar({
  items,
  data,
  tourNonce,
  onSelectItem,
}: {
  items: LiveItem[]
  data: LiveData
  /** Increment to (re)start the guided tour from outside (e.g. the Hero "Play Demo" CTA). */
  tourNonce: number
  onSelectItem: (item: LiveItem) => void
}) {
  const { lang } = useLang()
  const reduce = useReducedMotion() ?? false
  const [spotIdx, setSpotIdx] = useState(0)
  const [touring, setTouring] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [onScreen, setOnScreen] = useState(false)
  const [kbFocusWithin, setKbFocusWithin] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const nodeRefs = useRef<(HTMLButtonElement | null)[]>([])

  const nodes = useMemo(() => computeNodes(items), [items])
  // Clamp against the current list so a shrinking `items` can never index past the end.
  const activeIdx = items.length > 0 ? Math.min(Math.max(spotIdx, 0), items.length - 1) : 0
  const spotItem = items[activeIdx]

  // Visibility: the panel is `hidden` when its tab is inactive → reports not intersecting.
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const lastNonce = useRef(tourNonce)
  useEffect(() => {
    if (tourNonce === lastNonce.current) return
    lastNonce.current = tourNonce
    setTouring(true)
  }, [tourNonce])

  useEffect(() => {
    if (!touring || hovering || kbFocusWithin || !onScreen || items.length === 0) return
    const id = window.setInterval(() => {
      if (!document.hidden) setSpotIdx(i => (i + 1) % items.length)
    }, TOUR_MS)
    return () => window.clearInterval(id)
  }, [touring, hovering, kbFocusWithin, onScreen, items.length])

  // Pause the tour while keyboard focus is anywhere inside the radar region, so
  // the inspector never shifts under a keyboard / screen-reader user.
  const onRegionFocus = (e: FocusEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement
    let keyboard = true
    try {
      keyboard = t.matches(':focus-visible')
    } catch {
      /* older engines: assume keyboard */
    }
    if (keyboard) setKbFocusWithin(true)
  }
  const onRegionBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setKbFocusWithin(false)
  }

  const onNodeKey = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const last = items.length - 1
    let next: number
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = idx === last ? 0 : idx + 1
        break
      case 'ArrowLeft':
      case 'ArrowUp':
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
    setTouring(false)
    setSpotIdx(next)
    nodeRefs.current[next]?.focus()
  }

  if (!spotItem) return null

  return (
    <div ref={wrapRef} onFocus={onRegionFocus} onBlur={onRegionBlur} className="grid min-w-0 grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-10">
      {/* ── Constellation ─────────────────────────────── */}
      <div className="min-w-0">
        <div
          className="relative mx-auto w-full max-w-[340px] sm:max-w-[420px] lg:max-w-[460px]"
          onPointerEnter={e => {
            if (e.pointerType === 'mouse') setHovering(true)
          }}
          onPointerLeave={() => setHovering(false)}
        >
          <div
            role="group"
            aria-label={tx(ui.radar.constellation, lang).replace('{n}', String(items.length))}
            aria-describedby="radar-hint"
            className="relative aspect-square w-full"
          >
            {/* Live conic sweep beam (paused for reduced motion) */}
            <div aria-hidden="true" className="radar-beam" />
            <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full text-ink" aria-hidden="true">
              {/* Hairline concentric rings */}
              {[46, 34.5, 23, 11.5].map(r => (
                <circle key={`r-${r}`} cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeOpacity={0.07} strokeWidth="0.2" />
              ))}
              {/* Crosshair */}
              <line x1="2" y1="50" x2="98" y2="50" stroke="currentColor" strokeOpacity={0.05} strokeWidth="0.15" />
              <line x1="50" y1="2" x2="50" y2="98" stroke="currentColor" strokeOpacity={0.05} strokeWidth="0.15" />
              {/* Bezel: 72 precision ticks, every 6th long */}
              {Array.from({ length: 72 }, (_, k) => {
                const a = (k / 72) * Math.PI * 2
                const long = k % 6 === 0
                const r1 = 46
                const r2 = long ? 48.4 : 47.2
                return (
                  <line
                    key={`b-${k}`}
                    x1={50 + Math.cos(a) * r1}
                    y1={50 + Math.sin(a) * r1}
                    x2={50 + Math.cos(a) * r2}
                    y2={50 + Math.sin(a) * r2}
                    stroke="currentColor"
                    strokeOpacity={long ? 0.22 : 0.1}
                    strokeWidth={long ? 0.22 : 0.15}
                  />
                )
              })}
              {/* Axis ticks */}
              {[15, 26.5, 38, 62, 73.5, 85].map(t => (
                <g key={`t-${t}`}>
                  <line x1={t} y1="49.2" x2={t} y2="50.8" stroke="currentColor" strokeOpacity={0.14} strokeWidth="0.15" />
                  <line x1="49.2" y1={t} x2="50.8" y2={t} stroke="currentColor" strokeOpacity={0.14} strokeWidth="0.15" />
                </g>
              ))}
              {!reduce && (
                <line
                  x1="50"
                  y1="50"
                  x2="50"
                  y2="4"
                  stroke="currentColor" strokeOpacity={0.10}
                  strokeWidth="0.25"
                  className="origin-center animate-[radar-sweep_10s_linear_infinite]"
                />
              )}
              <circle cx="50" cy="50" r="0.45" fill="currentColor" />
              {/* Hairline from the core to the locked node */}
              {nodes[activeIdx] && (
                <line
                  x1="50"
                  y1="50"
                  x2={nodes[activeIdx].x}
                  y2={nodes[activeIdx].y}
                  stroke="currentColor" strokeOpacity={0.22}
                  strokeWidth="0.18"
                  strokeDasharray="0.6 0.8"
                />
              )}
            </svg>

            {nodes.map((n, i) => {
              const active = i === activeIdx
              const hit = Math.max(n.size, 28)
              // Graphite → obsidian as heat rises (monochrome, no hue).
              const ink = `rgba(var(--dot-rgb), ${(0.38 + (n.item.heatScore / 100) * 0.5).toFixed(2)})`
              return (
                <button
                  key={n.item.id}
                  ref={el => {
                    nodeRefs.current[i] = el
                  }}
                  type="button"
                  tabIndex={active ? 0 : -1}
                  aria-pressed={active}
                  aria-label={`${localTitle(n.item, lang)} · ${n.item.source} · ${formatMetric(n.item)}`}
                  onClick={() => {
                    setTouring(false)
                    setSpotIdx(i)
                  }}
                  onPointerEnter={e => {
                    if (e.pointerType === 'mouse') setSpotIdx(i)
                  }}
                  onFocus={() => setSpotIdx(i)}
                  onKeyDown={e => onNodeKey(e, i)}
                  className="absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  style={{ left: `${n.x}%`, top: `${n.y}%`, width: hit, height: hit }}
                >
                  <span
                    className="absolute left-1/2 top-1/2 rounded-full transition-transform duration-300"
                    style={{
                      backgroundColor: active ? 'var(--ink-primary)' : ink,
                      width: n.size,
                      height: n.size,
                      transform: 'translate(-50%, -50%)',
                    }}
                  />
                  {active && <Reticle size={n.size} reduce={reduce} />}
                </button>
              )
            })}
          </div>
        </div>
        <p id="radar-hint" className="mt-3 text-center text-[12px] text-meta">
          {tx(ui.radar.hint, lang)}
        </p>
      </div>

      {/* ── Intelligence card + controls ──────────────── */}
      <div className="flex min-w-0 flex-col gap-4">
        <InspectorCard item={spotItem} rank={activeIdx + 1} onSelect={onSelectItem} reduce={reduce} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            aria-pressed={touring}
            onClick={() => setTouring(t => !t)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-line/[0.10] bg-card px-4 text-[13px] font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {touring ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            {tx(touring ? ui.radar.pauseTour : ui.radar.playTour, lang)}
          </button>
          <ul aria-label={tx(ui.hero.legendLabel, lang)} className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            {data.sources.map(s => (
              <li key={s.name} className="inline-flex items-center gap-1.5">
                <SourceLabel source={s.name} />
                <span className="font-mono text-[11px] tabular-nums text-meta">{s.finalCount}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

function InspectorCard({
  item,
  rank,
  onSelect,
  reduce,
}: {
  item: LiveItem
  rank: number
  onSelect: (item: LiveItem) => void
  reduce: boolean
}) {
  const { lang } = useLang()
  const validUrl = isValidUrl(item.url)

  return (
    <div className="surface-card min-w-0 rounded-[18px] p-5 md:p-6">
      {/* Only the content re-animates per item; the action row below stays mounted so focus survives item changes. */}
      <motion.div
        key={item.id}
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="min-w-0"
      >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <SourceLabel source={item.source} />
        <span className="font-mono text-[12px] font-medium tabular-nums text-ink">{formatMetric(item)}</span>
        <span className="ml-auto flex items-center gap-2.5">
          <HeatMeta score={item.heatScore} label={tx(ui.common.heatBadge, lang)} />
          <span className="font-mono text-[11px] tabular-nums text-meta">
            {tx(ui.radar.rank, lang).replace('{n}', String(rank))}
          </span>
        </span>
      </div>
      <h3 className="mt-3 text-balance text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink md:text-lg">
        {localTitle(item, lang)}
      </h3>
      <p className="mt-1.5 line-clamp-3 text-[14px] leading-relaxed text-ink-2">{localSummary(item, lang)}</p>
      </motion.div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSelect(item)}
          className="btn-hardware inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {tx(ui.hero.runPlaybook, lang)}
        </button>
        {validUrl && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-studio hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {tx(ui.hero.openOriginal, lang)}
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  )
}

/** The single Electric Cobalt element on the radar: a precision lock-on reticle. */
function Reticle({ size, reduce }: { size: number; reduce: boolean }) {
  const d = size + 14
  return (
    <motion.span
      aria-hidden="true"
      key="reticle"
      initial={reduce ? false : { scale: 1.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none absolute left-1/2 top-1/2 -ml-[var(--r)] -mt-[var(--r)] rounded-full border-[1.25px] border-accent"
      style={{ width: d, height: d, ['--r' as string]: `${d / 2}px` }}
    >
      <span className="absolute -top-[6.25px] left-1/2 h-[5px] w-[1.25px] -translate-x-1/2 bg-accent" />
      <span className="absolute -bottom-[6.25px] left-1/2 h-[5px] w-[1.25px] -translate-x-1/2 bg-accent" />
      <span className="absolute -left-[6.25px] top-1/2 h-[1.25px] w-[5px] -translate-y-1/2 bg-accent" />
      <span className="absolute -right-[6.25px] top-1/2 h-[1.25px] w-[5px] -translate-y-1/2 bg-accent" />
    </motion.span>
  )
}
