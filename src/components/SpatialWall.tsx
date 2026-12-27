import { useState, useMemo } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import type { Lang } from '../i18n'
import {
  sourceList,
  categories,
  categoryI18n,
  localTitle,
  localSummary,
  formatMetric,
  isValidUrl,
  isEnriched,
  byHeat,
} from '../data'
import type { LiveItem, LiveData, Source, Category } from '../data'
import { SourceLabel, HeatMeta } from './Meta'
import { RaycastGlowCard } from './RaycastGlow'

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

  // Same comparator as the radar so ranks agree across every view.
  const sorted = useMemo(() => byHeat(items), [items])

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
    <section id="signals" className="px-4 py-24 md:px-6 md:py-28">
      <div className="bh-section mx-auto max-w-[1200px]">
        {/* Header */}
        <div className="bh-head max-w-2xl">
          <p className="meta-label">{tx(ui.wall.eyebrow, lang)}</p>
          <h2 className="display-2 mt-3 text-balance text-ink">{tx(ui.wall.title, lang)}</h2>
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
              className="surface-well flex w-max shrink-0 items-center gap-0.5 rounded-full p-[3px]"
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
                  {tx(categoryI18n[cat], lang)}
                  <span className="ml-1.5 font-mono text-[11px] tabular-nums text-meta">{data.categoryCounts[cat] ?? 0}</span>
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
                className="surface-well flex w-max shrink-0 items-center gap-0.5 rounded-full p-[3px]"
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
                      {src}
                      <span className="ml-1.5 font-mono text-[11px] tabular-nums text-meta">{info?.finalCount ?? 0}</span>
                    </FilterPill>
                  )
                })}
              </div>
            </div>

            <div
              role="group"
              aria-label={tx(ui.wall.viewLabel, lang)}
              className="surface-well flex w-max shrink-0 items-center rounded-full p-[3px]"
            >
              {(['wall', 'index'] as const).map(v => {
                const on = view === v
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setView(v)}
                    className={`relative flex min-h-10 cursor-pointer items-center whitespace-nowrap rounded-full px-4 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      on ? 'text-ink' : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {on && reduce && (
                      <span className="surface-thumb absolute inset-0 rounded-full" />
                    )}
                    {on && !reduce && (
                      <motion.span
                        layoutId="view-pill"
                        className="surface-thumb absolute inset-0 rounded-full"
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
              className="surface-card inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-full px-7 text-[15px] font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
      className={`relative flex min-h-10 cursor-pointer items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
        active ? 'text-ink' : 'text-ink-2 hover:text-ink'
      }`}
    >
      {active && reduce && (
        <span className="surface-thumb absolute inset-0 rounded-full" />
      )}
      {active && !reduce && (
        <motion.span
          layoutId={layoutId}
          className="surface-thumb absolute inset-0 rounded-full"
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
      className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-6 md:gap-5 lg:grid-cols-12"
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
              <RaycastGlowCard radius={20} className="h-full">
                {hero ? (
                  <HeroCard item={item} lang={lang} onClick={() => onSelectItem(item)} />
                ) : (
                  <StandardCard item={item} lang={lang} onClick={() => onSelectItem(item)} />
                )}
              </RaycastGlowCard>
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
    <article className="surface-card group relative flex h-full flex-col overflow-hidden rounded-[20px]">
      <div className="flex flex-1 flex-col p-6 md:p-8">
        <div className="flex min-w-0 items-center gap-3">
          <SourceLabel source={item.source} />
          <span className="truncate text-[12px] text-meta">{tx(categoryI18n[item.category], lang)}</span>
          <HeatMeta score={item.heatScore} label={tx(ui.common.heatBadge, lang)} className="ml-auto shrink-0" />
        </div>

        <p className="mt-6 font-mono text-[clamp(2.25rem,4.5vw,3.25rem)] font-medium leading-none tracking-[-0.04em] text-ink/85 tabular-nums">
          {metric}
        </p>

        <h3 className="mt-4 text-balance text-xl font-semibold leading-snug tracking-[-0.02em] text-ink md:text-[22px]">
          <button
            type="button"
            onClick={onClick}
            className="cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card after:absolute after:inset-0 after:z-10 after:rounded-[20px] after:content-['']"
          >
            {title}
          </button>
        </h3>
        <p className="mt-2 line-clamp-2 text-pretty text-[15px] leading-relaxed text-ink-2">
          {summary}
        </p>

        <div className="mt-auto pt-6">
          <div className="flex items-center justify-between gap-3 border-t border-line/[0.06] pt-3">
            <span className="text-[14px] font-medium text-ink-2 transition-colors group-hover:text-ink">
              {tx(ui.wall.runPlaybook, lang)} <span aria-hidden="true">→</span>
            </span>
            {isValidUrl(item.url) && (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={e => e.stopPropagation()}
                aria-label={`${tx(ui.hero.openOriginal, lang)} · ${item.source}`}
                className="relative z-20 inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-meta transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
              >
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            )}
          </div>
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
    <article className="surface-card group relative flex h-full flex-col overflow-hidden rounded-[20px]">
      <div className="flex flex-1 flex-col p-5">
        <div className="flex min-w-0 items-center gap-2">
          <SourceLabel source={item.source} />
          <HeatMeta score={item.heatScore} label={tx(ui.common.heatBadge, lang)} className="ml-auto shrink-0" />
        </div>

        <p className="mt-4 font-mono text-[24px] font-medium leading-none tracking-[-0.03em] text-ink/85 tabular-nums">
          {formatMetric(item)}
        </p>

        <h3 className="mt-3 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink md:text-base">
          <button
            type="button"
            onClick={onClick}
            className="cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card after:absolute after:inset-0 after:z-10 after:rounded-[20px] after:content-['']"
          >
            {title}
          </button>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-2">
          {summary}
        </p>

        <p className="mt-auto truncate pt-4 text-[12px] text-meta">
          {tx(categoryI18n[item.category], lang)}
        </p>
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
    <div className="surface-card mt-10 overflow-hidden rounded-[20px]">
      {/* Desktop header */}
      <div className="meta-label hidden border-b border-line/[0.06] bg-studio px-5 py-3 md:grid md:grid-cols-[2.5rem_7.5rem_1fr_7rem_7.5rem_3.5rem_4.5rem]">
        <span>#</span>
        <span>{tx(ui.drawer.source, lang)}</span>
        <span>{tx(ui.wall.thTitle, lang)}</span>
        <span>{tx(ui.wall.thCategory, lang)}</span>
        <span className="text-right">{tx(ui.wall.thMetric, lang)}</span>
        <span className="text-right">{tx(ui.drawer.heat, lang)}</span>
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
    <li className="border-b border-line/[0.05] last:border-b-0">
      {/* Desktop row */}
      <div className="hidden items-center gap-0 px-5 py-3 transition-colors hover:bg-studio/70 md:grid md:grid-cols-[2.5rem_7.5rem_1fr_7rem_7.5rem_3.5rem_4.5rem]">
        <span className="font-mono text-[12px] tabular-nums text-meta">{String(rank).padStart(2, '0')}</span>
        <span className="flex min-w-0 items-center pr-2">
          <SourceLabel source={item.source} />
        </span>
        <div className="min-w-0 pr-3">
          <button
            type="button"
            onClick={onSelect}
            className="max-w-full cursor-pointer truncate text-left text-[14px] font-semibold text-ink transition-colors hover:text-ink-2 focus-visible:outline-2 focus-visible:outline-accent"
          >
            {title}
          </button>
          <p className="truncate text-[12px] text-ink-2">{summary}</p>
        </div>
        <span className="truncate text-[12px] text-meta">
          {tx(categoryI18n[item.category], lang)}
        </span>
        <span className="whitespace-nowrap text-right font-mono text-[13px] font-medium tabular-nums text-ink">
          {formatMetric(item)}
        </span>
        <span className="text-right font-mono text-[12px] tabular-nums text-meta">
          {item.heatScore.toFixed(1)}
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
            className="flex h-8 cursor-pointer items-center rounded-lg border border-line/[0.10] bg-card px-2.5 text-[11px] font-semibold text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-accent"
          >
            Run
          </button>
        </span>
      </div>

      {/* Mobile card */}
      <button
        type="button"
        onClick={onSelect}
        className="flex w-full cursor-pointer items-start gap-3 p-4 text-left transition-colors hover:bg-studio/70 focus-visible:outline-2 focus-visible:outline-accent md:hidden"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center font-mono text-[11px] tabular-nums text-meta">
          {String(rank).padStart(2, '0')}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <SourceLabel source={item.source} />
            <span className="ml-auto shrink-0 font-mono text-[11px] tabular-nums text-ink">{formatMetric(item)}</span>
          </div>
          <p className="mt-1 truncate text-[14px] font-semibold text-ink">{title}</p>
          <p className="mt-0.5 line-clamp-1 text-[12px] text-ink-2">{summary}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="truncate text-[11px] text-meta">{tx(categoryI18n[item.category], lang)}</span>
            <HeatMeta score={item.heatScore} label={tx(ui.common.heatBadge, lang)} className="ml-auto shrink-0" />
          </div>
        </div>
      </button>
    </li>
  )
}
