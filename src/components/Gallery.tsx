import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLang, tx, ui } from '../i18n'
import { exhibits, categoryMap } from '../data'
import type { Exhibit } from '../data'
import type { Lang } from '../i18n'

type Filter = 'All' | 'Engineering' | 'Automation' | 'Research'

const filters: { key: Filter; label: typeof ui.gallery.all }[] = [
  { key: 'All', label: ui.gallery.all },
  { key: 'Engineering', label: ui.gallery.engineering },
  { key: 'Automation', label: ui.gallery.automation },
  { key: 'Research', label: ui.gallery.research },
]

export function Gallery({ onSelectExhibit }: { onSelectExhibit: (e: Exhibit) => void }) {
  const { lang } = useLang()
  const [filter, setFilter] = useState<Filter>('All')

  const filtered = filter === 'All' ? exhibits : exhibits.filter(e => e.category === filter)
  const isAll = filter === 'All'

  return (
    <section id="gallery" className="px-4 md:px-8 py-20 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-10">
        <h2 className="font-serif text-3xl md:text-4xl lg:text-5xl text-bone tracking-[-0.02em] leading-[1.02] mb-3">
          {tx(ui.gallery.title, lang)}
        </h2>
        <p className="text-muted text-sm md:text-base max-w-xl">
          {tx(ui.gallery.subtitle, lang)}
        </p>
      </div>

      {/* Filter pills */}
      <div className="flex gap-1 mb-8 flex-wrap">
        {filters.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className="relative px-4 py-1.5 min-h-[44px] rounded-full text-sm transition-colors cursor-pointer"
            style={{ color: filter === f.key ? '#F4F3EE' : '#9A9890' }}
          >
            {filter === f.key && (
              <motion.div
                layoutId="gallery-filter"
                className="absolute inset-0 rounded-full"
                style={{ background: '#16161A', border: '1px solid rgba(255,255,255,0.08)' }}
                transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
              />
            )}
            <span className="relative z-10">{tx(f.label, lang)}</span>
          </button>
        ))}
      </div>

      {/* Grid */}
      <motion.div
        layout
        className={`grid gap-5 ${
          isAll
            ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
            : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        <AnimatePresence mode="popLayout">
          {filtered.map((exhibit, idx) => {
            const featured = isAll && idx < 2
            return (
              <motion.div
                key={exhibit.id}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.35 }}
                className={featured ? 'lg:col-span-2' : ''}
              >
                <ExhibitCard
                  exhibit={exhibit}
                  featured={featured}
                  lang={lang}
                  onClick={() => onSelectExhibit(exhibit)}
                />
              </motion.div>
            )
          })}
        </AnimatePresence>
      </motion.div>
    </section>
  )
}

function ExhibitCard({
  exhibit,
  featured,
  lang,
  onClick,
}: {
  exhibit: Exhibit
  featured: boolean
  lang: Lang
  onClick: () => void
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
      className={`relative overflow-hidden rounded-lg cursor-pointer group ${
        featured ? 'aspect-[16/10]' : 'aspect-[4/3]'
      }`}
      style={{ border: '1px solid rgba(255,255,255,0.08)' }}
    >
      {/* Cover */}
      <img
        src={exhibit.cover}
        alt={tx(exhibit.title, lang)}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        loading="lazy"
      />

      {/* Hover sheen */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{
          background: 'linear-gradient(135deg, rgba(255,255,255,0.06) 0%, transparent 60%)',
        }}
      />

      {/* Bottom gradient scrim */}
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />

      {/* Content */}
      <div className="absolute inset-x-0 bottom-0 p-4 md:p-5">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <span className="font-mono text-xs text-muted">
            {String(exhibit.id).padStart(2, '0')}
          </span>
          <span className="text-xs text-vermilion-aa">
            {tx(categoryMap[exhibit.category], lang)}
          </span>
          <span className="text-xs text-bone/70">{exhibit.verified}</span>
          <span className="text-xs text-bone/60 hidden sm:inline">{exhibit.tools}</span>
        </div>
        <h3 className="font-serif text-lg md:text-xl text-bone leading-tight">
          {tx(exhibit.title, lang)}
        </h3>
        <p className="text-sm text-bone/70 mt-1 line-clamp-2">{tx(exhibit.outcome, lang)}</p>
      </div>
    </div>
  )
}
