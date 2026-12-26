import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import {
  sourceColors,
  categoryI18n,
  localTitle,
  localSummary,
  formatMetric,
  isValidUrl,
  pickFeatured,
} from '../data'
import type { LiveData, LiveItem } from '../data'
import { TiltSpotlightCard } from './TiltSpotlightCard'

/** 12-column asymmetric editorial rhythm: 7/5 · 5/7 · 6/6. */
const SPANS = ['lg:col-span-7', 'lg:col-span-5', 'lg:col-span-5', 'lg:col-span-7', 'lg:col-span-6', 'lg:col-span-6']

const cover = (i: number) => `${import.meta.env.BASE_URL}art/cover-${(i % 6) + 1}.webp`

export function FeaturedGallery({
  data,
  onSelectItem,
}: {
  data: LiveData
  onSelectItem: (item: LiveItem) => void
}) {
  const { lang } = useLang()
  const reduce = useReducedMotion() ?? false
  const featured = useMemo(() => pickFeatured(data.items), [data.items])

  return (
    <section id="featured" aria-labelledby="featured-title" className="px-4 pt-24 md:px-6 md:pt-32">
      <div className="mx-auto max-w-[1200px]">
        <div className="max-w-2xl">
          <p className="text-[15px] font-semibold text-accent-ink">{tx(ui.featured.eyebrow, lang)}</p>
          <h2 id="featured-title" className="display-2 mt-2 text-balance text-ink">
            {tx(ui.featured.title, lang)}
          </h2>
          <p className="mt-4 text-pretty text-[17px] leading-relaxed text-ink-2 md:text-lg">
            {tx(ui.featured.subtitle, lang).replace('{s}', String(data.sources.length))}
          </p>
        </div>

        <ul className="mt-12 grid grid-cols-1 gap-5 md:mt-14 md:grid-cols-2 lg:grid-cols-12 lg:gap-6">
          {featured.map((item, i) => (
            <motion.li
              key={item.id}
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.7, delay: (i % 2) * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className={`min-w-0 ${SPANS[i] ?? 'lg:col-span-6'}`}
            >
              <TiltSpotlightCard radius={28}>
                <FeaturedCard item={item} index={i} onSelect={onSelectItem} />
              </TiltSpotlightCard>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function FeaturedCard({
  item,
  index,
  onSelect,
}: {
  item: LiveItem
  index: number
  onSelect: (item: LiveItem) => void
}) {
  const { lang } = useLang()
  const color = sourceColors[item.source]
  const region = ui.region[item.sourceRegion]
  const validUrl = isValidUrl(item.url)

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-[28px] border border-black/[0.06] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
      {/* Studio image frame */}
      <div className="p-2.5">
        <div className="relative h-[240px] overflow-hidden rounded-[20px] bg-studio sm:h-[300px]">
          <img
            src={cover(index)}
            alt=""
            width={1280}
            height={800}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
          />
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1.5 text-[12px] font-medium text-ink shadow-[0_2px_10px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.05] backdrop-blur-md">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
            {item.source}
          </span>
          <span className="absolute right-3 top-3 flex items-center gap-1.5">
            <span className="rounded-full bg-white/75 px-3 py-1.5 font-mono text-[12px] font-medium tabular-nums text-ink shadow-[0_2px_10px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.05] backdrop-blur-md">
              {formatMetric(item)}
            </span>
            <span className="rounded-full bg-accent/90 px-2.5 py-1.5 font-mono text-[11px] font-semibold tabular-nums text-white shadow-[0_2px_10px_rgba(0,113,227,0.25)] backdrop-blur-md">
              {tx(ui.common.heatBadge, lang)} {item.heatScore}
            </span>
          </span>
        </div>
      </div>

      {/* Editorial body */}
      <div className="flex min-w-0 flex-1 flex-col px-6 pb-6 pt-3 md:px-7 md:pb-7">
        <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-accent-ink">
          {tx(categoryI18n[item.category], lang)}
        </p>
        <h3 className="mt-2 text-balance text-[21px] font-semibold leading-snug tracking-[-0.015em] text-ink md:text-[23px]">
          {localTitle(item, lang)}
        </h3>
        <p className="mt-2 line-clamp-2 text-pretty text-[15px] leading-relaxed text-ink-2">{localSummary(item, lang)}</p>
        <p className="mt-3 truncate text-[13px] text-ink-2">
          {item.author}
          {region && <span aria-hidden="true"> · </span>}
          {region && tx(region, lang)}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
          <button
            type="button"
            onClick={() => onSelect(item)}
            className="relative z-30 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-[14px] font-medium text-white transition-colors hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {tx(ui.featured.cta, lang)}
          </button>
          {validUrl && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="relative z-30 inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {tx(ui.hero.openOriginal, lang)}
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
