import { useState, useMemo } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, Flame, Zap } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import type { Lang } from '../i18n'
import {
  sourceColors,
  sourceList,
  categories,
  categoryI18n,
  localTitle,
  localSummary,
  formatMetric,
  isValidUrl,
  isEnriched,
} from '../data'
import type { LiveItem, LiveData, Source, Category } from '../data'

type View = 'wall' | 'index'

const SPAN_PATTERN = [8, 4, 4, 4, 4, 6, 3, 3, 4, 4, 4]
const DEFAULT_SHOW = 40

function colSpanClass(idx: number): string {
  const span = SPAN_PATTERN[idx % SPAN_PATTERN.length]
  if (span === 8) return 'md:col-span-6 lg:col-span-8'
  if (span === 6) return 'md:col-span-6 lg:col-span-6'
  if (span === 3) return 'md:col-span-3 lg:col-span-3'
  return 'md:col-span-3 lg:col-span-4'
}

function isHero(idx: number): boolean {
  const mod = idx % SPAN_PATTERN.length
  return mod === 0 || mod === 5
}

export function SpatialWall({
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
  const [catFilter, setCatFilter] = useState<Category | null>(null)
  const [srcFilter, setSrcFilter] = useState<Source | null>(null)
  const [view, setView] = useState<View>('wall')
  const [showAll, setShowAll] = useState(false)

  const sorted = useMemo(
    () => [...items].sort((a, b) => b.heatScore - a.heatScore),
    [items],
  )

  const filtered = useMemo(() => {
    let list = sorted
    if (catFilter) list = list.filter(i => i.category === catFilter)
    if (srcFilter) list = list.filter(i => i.source === srcFilter)
    return list
  }, [sorted, catFilter, srcFilter])

  const noFilter = !catFilter && !srcFilter
  const visible = noFilter && !showAll ? filtered.slice(0, DEFAULT_SHOW) : filtered
  const totalFiltered = filtered.length
  const canToggle = noFilter && filtered.length > DEFAULT_SHOW

  return (
    <section id="wall" className="scroll-mt-20 px-4 py-24 md:px-6 md:py-32">
      <div className="mx-auto max-w-[1200px]">
        {/* Header */}
        <div className="max-w-2xl">
          <p className="text-[15px] font-semibold text-accent-ink">{tx(ui.wall.eyebrow, lang)}</p>
          <h2 className="display-2 mt-2 text-balance text-ink">{tx(ui.wall.title, lang)}</h2>
          <p className="mt-4 text-pretty text-[17px] leading-relaxed text-ink-2 md:text-lg">
            {tx(ui.wall.subtitle, lang)
              .replace('{enriched}', String(items.filter(isEnriched).length))
              .replace('{total}', String(items.length))
              .replace('{sources}', String(data.sources.length))}
          </p>
        </div>

        {/* Filter dock */}
        <div className="mt-10 space-y-3 md:mt-12">
          {/* Category pills */}
          <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <div
              role="group"
              aria-label={tx(ui.wall.filterLabel, lang)}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-studio p-1"
            >
              <FilterPill
                active={catFilter === null}
                onClick={() => setCatFilter(null)}
                reduce={reduce}
                layoutId="cat-pill"
              >
                {tx(ui.wall.all, lang)}
              </FilterPill>
              {categories.map(cat => (
                <FilterPill
                  key={cat}
                  active={catFilter === cat}
                  onClick={() => setCatFilter(catFilter === cat ? null : cat)}
                  reduce={reduce}
                  layoutId="cat-pill"
                >
                  {tx(categoryI18n[cat], lang)}{' '}
                  <span className="text-ink-2">({data.categoryCounts[cat] ?? 0})</span>
                </FilterPill>
              ))}
            </div>
          </div>

          {/* Source pills + View switcher */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
              <div
                role="group"
                aria-label={tx(ui.wall.sourceLabel, lang)}
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-studio p-1"
              >
                <FilterPill
                  active={srcFilter === null}
                  onClick={() => setSrcFilter(null)}
                  reduce={reduce}
                  layoutId="src-pill"
                >
                  {tx(ui.wall.allSources, lang)}
                </FilterPill>
                {sourceList.map(src => {
                  const info = data.sources.find(s => s.name === src)
                  return (
                    <FilterPill
                      key={src}
                      active={srcFilter === src}
                      onClick={() => setSrcFilter(srcFilter === src ? null : src)}
                      reduce={reduce}
                      layoutId="src-pill"
                    >
                      <span
                        className="mr-1 inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: sourceColors[src] }}
                        aria-hidden="true"
                      />
                      {src}{' '}
                      <span className="text-ink-2">({info?.finalCount ?? 0})</span>
                    </FilterPill>
                  )
                })}
              </div>
            </div>

            <div
              role="group"
              aria-label={tx(ui.wall.viewLabel, lang)}
              className="flex shrink-0 items-center rounded-full bg-studio p-1"
            >
              {(['wall', 'index'] as const).map(v => {
                const on = view === v
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setView(v)}
                    className={`relative flex min-h-11 cursor-pointer items-center whitespace-nowrap rounded-full px-4 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      on ? 'text-ink' : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {on && reduce && (
                      <span className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.05]" />
                    )}
                    {on && !reduce && (
                      <motion.span
                        layoutId="view-pill"
                        className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.05]"
                        transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
                      />
                    )}
                    <span className="relative z-10">
                      {tx(v === 'wall' ? ui.wall.viewWall : ui.wall.viewIndex, lang)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Content */}
        {view === 'wall' ? (
          <WallGrid
            items={visible}
            lang={lang}
            reduce={reduce}
            onSelectItem={onSelectItem}
          />
        ) : (
          <FastIndex
            items={visible}
            lang={lang}
            onSelectItem={onSelectItem}
          />
        )}

        {/* Show all toggle */}
        {canToggle && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAll(s => !s)}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-black/[0.12] bg-white px-7 text-[15px] font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {showAll
                ? tx(ui.wall.showTop, lang).replace('{n}', String(DEFAULT_SHOW))
                : tx(ui.wall.showAll, lang).replace('{n}', String(totalFiltered))}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

/* ── Filter pill ──────────────────────────────────────── */

function FilterPill({
  active,
  onClick,
  reduce,
  layoutId,
  children,
}: {
  active: boolean
  onClick: () => void
  reduce: boolean
  layoutId: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`relative flex min-h-11 cursor-pointer items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
        active ? 'text-ink' : 'text-ink-2 hover:text-ink'
      }`}
    >
      {active && reduce && (
        <span className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.05]" />
      )}
      {active && !reduce && (
        <motion.span
          layoutId={layoutId}
          className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.05]"
          transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
        />
      )}
      <span className="relative z-10">{children}</span>
    </button>
  )
}

/* ── Spatial Wall grid ────────────────────────────────── */

function WallGrid({
  items,
  lang,
  reduce,
  onSelectItem,
}: {
  items: LiveItem[]
  lang: Lang
  reduce: boolean
  onSelectItem: (item: LiveItem) => void
}) {
  return (
    <motion.div
      layout={!reduce}
      className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-6 md:gap-5 lg:grid-cols-12"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {items.map((item, idx) => {
          const hero = isHero(idx)
          return (
            <motion.div
              key={item.id}
              layout={!reduce}
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className={`min-w-0 ${colSpanClass(idx)}`}
            >
              {hero ? (
                <HeroCard item={item} lang={lang} onClick={() => onSelectItem(item)} />
              ) : (
                <StandardCard item={item} lang={lang} onClick={() => onSelectItem(item)} />
              )}
            </motion.div>
          )
        })}
      </AnimatePresence>
    </motion.div>
  )
}

/* ── Hero spotlight card ──────────────────────────────── */

function HeroCard({
  item,
  lang,
  onClick,
}: {
  item: LiveItem
  lang: Lang
  onClick: () => void
}) {
  const title = localTitle(item, lang)
  const summary = localSummary(item, lang)
  const metric = formatMetric(item)

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[20px] border border-black/[0.06] bg-white transition-shadow duration-300 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.14)]">
      <div className="flex flex-1 flex-col p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <SourceBadge source={item.source} />
          <HeatPill score={item.heatScore} />
          <span className="rounded-full bg-studio px-2.5 py-1 text-[12px] font-medium text-ink">
            {tx(categoryI18n[item.category], lang)}
          </span>
        </div>

        <p className="mt-5 font-mono text-[clamp(2rem,5vw,3.5rem)] font-semibold leading-none tracking-tight text-ink/10">
          {metric}
        </p>

        <h3 className="mt-3 text-balance text-xl font-semibold leading-snug tracking-[-0.02em] text-ink md:text-[22px]">
          <button
            type="button"
            onClick={onClick}
            className="cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] focus-visible:ring-offset-2 after:absolute after:inset-0 after:z-10 after:rounded-[20px] after:content-['']"
          >
            {title}
          </button>
        </h3>
        <p className="mt-2 line-clamp-3 text-pretty text-[15px] leading-relaxed text-ink-2">
          {summary}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
          <span className="inline-flex items-center gap-1 text-[15px] font-medium text-accent-ink">
            {tx(ui.wall.runPlaybook, lang)}
            <Zap size={14} aria-hidden="true" />
          </span>
          {isValidUrl(item.url) && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="relative z-20 inline-flex items-center gap-1 text-[13px] text-ink-2 transition-colors hover:text-ink"
            >
              {item.source} <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

/* ── Standard / compact card ──────────────────────────── */

function StandardCard({
  item,
  lang,
  onClick,
}: {
  item: LiveItem
  lang: Lang
  onClick: () => void
}) {
  const title = localTitle(item, lang)
  const summary = localSummary(item, lang)

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[20px] border border-black/[0.06] bg-white transition-shadow duration-300 hover:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.12)]">
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: sourceColors[item.source] }}
            aria-hidden="true"
          />
          <span className="text-[12px] font-medium text-ink-2">{item.source}</span>
          <span className="ml-auto font-mono text-[12px] font-medium text-ink-2">
            {formatMetric(item)}
          </span>
        </div>

        <h3 className="mt-3 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink md:text-base">
          <button
            type="button"
            onClick={onClick}
            className="cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] focus-visible:ring-offset-2 after:absolute after:inset-0 after:z-10 after:rounded-[20px] after:content-['']"
          >
            {title}
          </button>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-2">
          {summary}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <span className="rounded-full bg-studio px-2 py-0.5 text-[11px] font-medium text-ink">
            {tx(categoryI18n[item.category], lang)}
          </span>
          <HeatPill score={item.heatScore} small />
        </div>
      </div>
    </article>
  )
}

/* ── Fast Index view ──────────────────────────────────── */

function FastIndex({
  items,
  lang,
  onSelectItem,
}: {
  items: LiveItem[]
  lang: Lang
  onSelectItem: (item: LiveItem) => void
}) {
  return (
    <div className="mt-8 overflow-hidden rounded-[20px] border border-black/[0.06] bg-white">
      {/* Desktop header */}
      <div className="hidden border-b border-black/[0.06] bg-studio/60 px-5 py-2.5 text-[11.5px] font-semibold text-ink-2 md:grid md:grid-cols-[2.5rem_6rem_1fr_8rem_5.5rem_5rem_4.5rem]">
        <span>#</span>
        <span>{tx(ui.drawer.source, lang)}</span>
        <span>{tx(ui.wall.thTitle, lang)}</span>
        <span>{tx(ui.wall.thCategory, lang)}</span>
        <span className="text-right">{tx(ui.wall.thMetric, lang)}</span>
        <span className="text-center">{tx(ui.drawer.heat, lang)}</span>
        <span />
      </div>

      <ul>
        {items.map((item, idx) => (
          <FastIndexRow
            key={item.id}
            item={item}
            rank={idx + 1}
            lang={lang}
            onSelect={() => onSelectItem(item)}
          />
        ))}
      </ul>
    </div>
  )
}

function FastIndexRow({
  item,
  rank,
  lang,
  onSelect,
}: {
  item: LiveItem
  rank: number
  lang: Lang
  onSelect: () => void
}) {
  const title = localTitle(item, lang)
  const summary = localSummary(item, lang)

  return (
    <li className="border-b border-black/[0.04] last:border-b-0">
      {/* Desktop row */}
      <div className="hidden items-center gap-0 px-5 py-3 transition-colors hover:bg-studio/40 md:grid md:grid-cols-[2.5rem_6rem_1fr_8rem_5.5rem_5rem_4.5rem]">
        <span className="font-mono text-[12px] font-semibold text-ink-2">{rank}</span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: sourceColors[item.source] }}
            aria-hidden="true"
          />
          <span className="truncate text-[12px] font-medium text-ink">{item.source}</span>
        </span>
        <div className="min-w-0 pr-3">
          <button
            type="button"
            onClick={onSelect}
            className="cursor-pointer truncate text-left text-[14px] font-semibold text-ink transition-colors hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            {title}
          </button>
          <p className="truncate text-[12px] text-ink-2">{summary}</p>
        </div>
        <span className="truncate rounded-full bg-studio px-2 py-0.5 text-center text-[11px] font-medium text-ink">
          {tx(categoryI18n[item.category], lang)}
        </span>
        <span className="text-right font-mono text-[13px] font-medium text-ink">
          {formatMetric(item)}
        </span>
        <span className="text-center">
          <HeatPill score={item.heatScore} small />
        </span>
        <span className="flex justify-end gap-1">
          {isValidUrl(item.url) && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-studio hover:text-ink"
              aria-label={`${item.source} ↗`}
            >
              <ArrowUpRight size={14} />
            </a>
          )}
          <button
            type="button"
            onClick={onSelect}
            className="flex h-8 cursor-pointer items-center rounded-lg bg-ink px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-accent"
          >
            Run
          </button>
        </span>
      </div>

      {/* Mobile card */}
      <button
        type="button"
        onClick={onSelect}
        className="flex w-full cursor-pointer items-start gap-3 p-4 text-left transition-colors hover:bg-studio/40 focus-visible:outline-2 focus-visible:outline-accent md:hidden"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-studio font-mono text-[11px] font-bold text-ink-2">
          {rank}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: sourceColors[item.source] }}
              aria-hidden="true"
            />
            <span className="text-[11px] font-medium text-ink-2">{item.source}</span>
            <span className="ml-auto font-mono text-[11px] text-ink-2">{formatMetric(item)}</span>
          </div>
          <p className="mt-1 truncate text-[14px] font-semibold text-ink">{title}</p>
          <p className="mt-0.5 line-clamp-1 text-[12px] text-ink-2">{summary}</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="rounded-full bg-studio px-2 py-0.5 text-[10px] font-medium text-ink">
              {tx(categoryI18n[item.category], lang)}
            </span>
            <HeatPill score={item.heatScore} small />
          </div>
        </div>
      </button>
    </li>
  )
}

/* ── Shared badges ────────────────────────────────────── */

function SourceBadge({ source }: { source: Source }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-studio px-2.5 py-1 text-[12px] font-medium text-ink">
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: sourceColors[source] }}
        aria-hidden="true"
      />
      {source}
    </span>
  )
}

function HeatPill({ score, small }: { score: number; small?: boolean }) {
  const bg =
    score >= 80
      ? 'bg-[rgba(239,68,68,0.10)] text-[#DC2626]'
      : score >= 50
        ? 'bg-[rgba(245,158,11,0.10)] text-[#D97706]'
        : 'bg-[rgba(0,113,227,0.08)] text-accent-ink'

  if (small) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${bg}`}
      >
        <Flame size={10} aria-hidden="true" />
        {score}
      </span>
    )
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums ${bg}`}
    >
      <Flame size={12} aria-hidden="true" />
      {score}
    </span>
  )
}
