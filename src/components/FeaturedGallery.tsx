import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import {
  categoryI18n,
  localTitle,
  localSummary,
  formatMetric,
  isValidUrl,
  pickFeatured,
} from '../data'
import type { LiveData, LiveItem } from '../data'
import { TiltSpotlightCard } from './TiltSpotlightCard'
import { SourceLabel } from './Meta'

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
    <section id="featured" aria-labelledby="featured-title" className="px-4 py-24 md:px-6 md:py-28">
      <div className="bh-section mx-auto max-w-[1200px]">
        <div className="bh-head max-w-2xl">
          <p className="meta-label">{tx(ui.featured.eyebrow, lang)}</p>
          <h2 id="featured-title" className="display-2 mt-3 text-balance text-ink">
            {tx(ui.featured.title, lang)}
          </h2>
          <p className="mt-4 text-pretty text-[17px] leading-relaxed text-ink-2 md:text-lg">
            {tx(ui.featured.subtitle, lang).replace('{s}', String(data.sources.length))}
          </p>
        </div>

        <ul className="mt-12 grid grid-cols-1 gap-8 md:mt-14 md:grid-cols-2 lg:grid-cols-12">
          {featured.map((item, i) => (
            <motion.li
              key={item.id}
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.7, delay: (i % 2) * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className={`min-w-0 ${SPANS[i] ?? 'lg:col-span-6'}`}
            >
              <TiltSpotlightCard radius={24}>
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
  const region = ui.region[item.sourceRegion]
  const validUrl = isValidUrl(item.url)

  return (
    <article className="surface-card relative flex h-full min-w-0 flex-col overflow-hidden rounded-[24px]">
      {/* Pure, uninterrupted sculpture — nothing pasted over the photography */}
      <div className="p-2">
        {/* Night: dark-keyed sculpture — the white studio sweep becomes matte obsidian and the
            piece reads as brushed titanium / amber-lit glass; a radial vignette melts the edges
            into the card (no light frame). Day: the original studio photography, untouched. */}
        <div data-cover={(index % 6) + 1} className="bh-cover h-[240px] overflow-hidden rounded-2xl bg-[#F5F5F7] sm:h-[300px] dark:relative dark:bg-[#0A0B0F]">
          <div className="h-full w-full overflow-hidden">
            <img
              src={cover(index)}
              alt=""
              width={1280}
              height={800}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-[transform,filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
            />
          </div>
        </div>
      </div>

      {/* Editorial body */}
      <div className="flex min-w-0 flex-1 flex-col px-6 pb-6 pt-4 md:px-7 md:pb-7">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
            <SourceLabel source={item.source} />
            <span className="text-quiet" aria-hidden="true">·</span>
            <span className="shrink-0 font-mono text-[11.5px] tabular-nums text-ink-2">{formatMetric(item)}</span>
          </span>
          <span className="truncate text-[12px] text-meta">{tx(categoryI18n[item.category], lang)}</span>
        </div>
        <h3 className="mt-3 text-balance text-[21px] font-semibold leading-snug tracking-[-0.02em] text-ink md:text-[22px]">
          {localTitle(item, lang)}
        </h3>
        <p className="mt-1.5 line-clamp-1 text-[15px] leading-relaxed text-ink-2">{localSummary(item, lang)}</p>
        <div className="mt-auto pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/[0.06] pt-3">
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="relative z-30 -ml-3 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {tx(ui.featured.cta, lang)}
            </button>
            <span className="flex min-w-0 items-center gap-1">
              <span className="hidden truncate text-[12px] text-meta sm:inline">
                {item.author}
                {region && <span aria-hidden="true"> · </span>}
                {region && tx(region, lang)}
              </span>
              {validUrl && (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${tx(ui.hero.openOriginal, lang)} · ${item.source}`}
                  className="relative z-30 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-meta transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              )}
            </span>
          </div>
        </div>
      </div>
    </article>
  )
}
