import { useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { ArrowRight, Clock } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import { exhibits, categoryMap } from '../data'
import type { Exhibit, Category } from '../data'
import type { Lang } from '../i18n'
import { TiltSpotlightCard } from './TiltSpotlightCard'
import { useFineMotion } from '../hooks/useMediaQuery'

type Filter = 'All' | Category
const filters: Filter[] = ['All', 'Build', 'Productivity', 'Research']

/* Editorial 12-col rhythm: 7·5 / 5·7 / 6·6 */
const spanAll = ['lg:col-span-7', 'lg:col-span-5', 'lg:col-span-5', 'lg:col-span-7', 'lg:col-span-6', 'lg:col-span-6']

export function Gallery({ onSelectExhibit }: { onSelectExhibit: (e: Exhibit) => void }) {
  const { lang } = useLang()
  const [filter, setFilter] = useState<Filter>('All')
  const reduce = useReducedMotion() ?? false

  const isAll = filter === 'All'
  const list = isAll ? exhibits : exhibits.filter(e => e.category === filter)

  return (
    <section id="workflows" className="px-4 py-24 md:px-6 md:py-32">
      <div className="mx-auto max-w-[1200px]">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-[15px] font-semibold text-accent-ink">{tx(ui.gallery.eyebrow, lang)}</p>
            <h2 className="display-2 mt-2 text-balance text-ink">{tx(ui.gallery.title, lang)}</h2>
            <p className="mt-4 text-pretty text-[17px] leading-relaxed text-ink-2 md:text-lg">
              {tx(ui.gallery.subtitle, lang)}
            </p>
          </div>

          <div
            role="group"
            aria-label={tx(ui.gallery.filterLabel, lang)}
            className="no-scrollbar -mx-4 flex overflow-x-auto px-4 md:mx-0 md:px-0"
          >
            <div className="flex shrink-0 rounded-full bg-studio p-1">
              {filters.map(f => {
                const active = filter === f
                return (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(f)}
                    className={`relative flex min-h-[44px] cursor-pointer items-center whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      active ? 'text-ink' : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {active && reduce && (
                      <span className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.05]" />
                    )}
                    {active && !reduce && (
                      <motion.span
                        layoutId="gallery-filter"
                        className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.05]"
                        transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
                      />
                    )}
                    <span className="relative z-10">
                      {f === 'All' ? tx(ui.gallery.all, lang) : tx(categoryMap[f], lang)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <motion.ul layout={!reduce} className="mt-12 grid grid-cols-1 gap-5 md:mt-14 md:grid-cols-2 md:gap-6 lg:grid-cols-12">
          <AnimatePresence mode="popLayout" initial={false}>
            {list.map((exhibit, idx) => (
              <motion.li
                key={exhibit.id}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className={`min-w-0 ${isAll ? spanAll[idx] : 'lg:col-span-6'}`}
              >
                <TiltSpotlightCard>
                  <ExhibitCard exhibit={exhibit} lang={lang} onClick={() => onSelectExhibit(exhibit)} />
                </TiltSpotlightCard>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      </div>
    </section>
  )
}

function ExhibitCard({ exhibit, lang, onClick }: { exhibit: Exhibit; lang: Lang; onClick: () => void }) {
  // Hover motion (lift via the tilt wrapper, image zoom, arrow nudge) only on fine pointers
  // with motion allowed; touch + reduced-motion users get a static, color-only hover.
  const motionOk = useFineMotion()
  return (
    <article className={`group relative flex h-full w-full flex-col overflow-hidden rounded-[24px] border border-black/[0.05] bg-studio text-left transition-[box-shadow,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-studio-hover hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.18)] has-[button:focus-visible]:outline-2 has-[button:focus-visible]:outline-offset-4 has-[button:focus-visible]:outline-accent`}>
      {/* Unobstructed 16:10 studio photograph */}
      <div className="relative aspect-[16/10] w-full overflow-hidden lg:aspect-auto lg:h-[340px] xl:h-[380px]">
        <img
          src={exhibit.cover}
          alt={tx(exhibit.title, lang)}
          width={1280}
          height={800}
          loading="lazy"
          decoding="async"
          className={`h-full w-full object-cover ${motionOk ? 'transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]' : ''}`}
        />
      </div>

      {/* Caption block — always dark ink on light surface */}
      <div className="flex flex-1 flex-col bg-white px-6 pt-5 pb-6 md:px-7 md:pt-6 md:pb-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-studio px-2.5 py-1 text-[12px] font-medium text-ink">
            {tx(categoryMap[exhibit.category], lang)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(0,113,227,0.08)] px-2.5 py-1 text-[12px] font-medium text-accent-ink">
            <Clock size={12} aria-hidden="true" />
            {tx(exhibit.timeSaved, lang)}
          </span>
        </div>
        <h3 className="mt-3 text-balance text-xl font-semibold leading-snug tracking-[-0.02em] text-ink md:text-[22px]">
          {/* Stretched button: its ::after covers the whole card, so the entire card stays clickable */}
          <button
            type="button"
            onClick={onClick}
            className="cursor-pointer text-left outline-none after:absolute after:inset-0 after:z-10 after:rounded-[24px] after:content-['']"
          >
            {tx(exhibit.title, lang)}
          </button>
        </h3>
        <p className="mt-2 text-pretty text-[15px] leading-relaxed text-ink-2">{tx(exhibit.summary, lang)}</p>
        <span className="mt-auto inline-flex items-center gap-1 pt-5 text-[15px] font-medium text-accent-ink">
          {tx(ui.gallery.cta, lang)}
          <ArrowRight size={16} className={motionOk ? 'transition-transform duration-300 group-hover:translate-x-1' : ''} aria-hidden="true" />
        </span>
      </div>
    </article>
  )
}
