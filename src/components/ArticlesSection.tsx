import { ArrowRight } from 'lucide-react'
import { useLang, tx, ui, langTagMap } from '../i18n'
import type { Lang, T } from '../i18n'
import { domId, formatFeedDate, isNum, isVerifiedOfficial, pick, usd, useWave1, type Article, type OfficialPricing } from '../wave1'
import { SectionHead, Wave1Status } from './Wave1Bits'
import { RaycastGlowCard } from './RaycastGlow'

export function ArticlesSection({ onOpen }: { onOpen: (id: string) => void }) {
  const { lang } = useLang()
  const { feed, loading } = useWave1()
  const articles = feed?.articles ?? []

  return (
    <section id="articles" aria-labelledby="articles-title" className="px-4 py-24 md:px-6 md:py-28">
      <div className="mx-auto max-w-[1200px]">
        <SectionHead eyebrow={tx(ui.articles.eyebrow, lang)} title={tx(ui.articles.title, lang)} titleId="articles-title">
          <p className="mt-4 text-pretty text-[17px] leading-relaxed text-ink-2 md:text-lg">{tx(ui.articles.subtitle, lang)}</p>
          {lang === 'es' && <p className="mt-2 text-[13px] text-meta">{tx(ui.articles.langNote, lang)}</p>}
        </SectionHead>

        {!feed || articles.length === 0 ? (
          <Wave1Status loading={loading} />
        ) : (
          <ul className="mt-8 grid grid-cols-1 gap-4 md:mt-12 md:gap-6 lg:grid-cols-3">
            {articles.map(a => (
              <li key={a.id} className="min-w-0">
                <RaycastGlowCard radius={24} className="h-full">
                  <ArticleCard a={a} lang={lang} onOpen={() => onOpen(a.id)} />
                </RaycastGlowCard>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

/** "Claude Sonnet 5.6 + Claude API + … = outcome" — the recipe line. */
export function RecipeLine({ a, lang, clamp = true }: { a: Article; lang: Lang; clamp?: boolean }) {
  const outcome = pick(a.recipe.outcome, lang)
  return (
    <p className={`text-[13px] leading-relaxed text-ink-2 ${clamp ? 'line-clamp-4' : ''}`}>
      <span className="font-semibold text-ink">{a.recipe.aiModel}</span>
      {a.recipe.toolchain.map(t => (
        <span key={t}>
          <span className="px-1 font-mono text-meta">+</span>
          <span className="text-ink">{t}</span>
        </span>
      ))}
      {outcome && (
        <>
          <span className="px-1 font-mono text-meta">=</span>
          {outcome}
        </>
      )}
    </p>
  )
}

/** Localized tier label ("off-peak" → "Off-peak" / "離峰"); raw value if unknown. */
export function tierText(tier: string, lang: Lang): string {
  const t = ui.articles.tier[tier] as T | undefined
  return t ? tx(t, lang) : tier
}

/** Tier pill — sits outside any truncated text so it survives narrow screens. */
export function TierBadge({ tier, lang }: { tier: string; lang: Lang }) {
  return (
    <span className="shrink-0 rounded-full border border-line/[0.10] px-2 py-1 text-[11px] leading-none font-medium whitespace-nowrap text-ink-2">
      <span className="sr-only">{tx(ui.articles.tierLabel, lang)}: </span>
      {tierText(tier, lang)}
    </span>
  )
}

/**
 * Official pricing rows grouped by verification: only `verified_official`
 * rows sit under the "Verified official API pricing" heading.
 */
export function PricingGroups({ pricing, lang, size }: { pricing: OfficialPricing[]; lang: Lang; size: 'card' | 'reader' }) {
  const verified = pricing.filter(p => isVerifiedOfficial(p.status))
  const other = pricing.filter(p => !isVerifiedOfficial(p.status))
  const groups = [
    { key: 'verified', rows: verified, label: ui.articles.officialPricing },
    { key: 'other', rows: other, label: ui.articles.apiPricing },
  ].filter(g => g.rows.length > 0)
  return (
    <>
      {groups.map((g, i) => (
        <div key={g.key} className={i > 0 ? (size === 'card' ? 'mt-4' : 'mt-6') : ''}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            {size === 'card' ? (
              <p className="text-[12px] font-semibold text-ink">{tx(g.label, lang)}</p>
            ) : (
              <h3 className="text-[17px] font-semibold text-ink">{tx(g.label, lang)}</h3>
            )}
            <p className={`${size === 'card' ? 'text-[11px]' : 'text-[12px]'} text-meta`}>{tx(ui.articles.perMillion, lang)}</p>
          </div>
          <ul className={`${size === 'card' ? 'mt-2' : 'mt-3'} divide-y divide-line/[0.06] border-y border-line/[0.06]`}>
            {g.rows.map(p => (
              <PriceRow key={`${p.key ?? p.model}-${p.tier ?? ''}`} p={p} lang={lang} />
            ))}
          </ul>
        </div>
      ))}
    </>
  )
}

export function PriceRow({ p, lang }: { p: OfficialPricing; lang: Lang }) {
  return (
    <li className="flex min-w-0 items-center justify-between gap-3 py-2 text-[13px]">
      <span className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 truncate text-ink" title={p.model}>
          {p.model}
        </span>
        {p.tier && p.tier !== 'standard' && <TierBadge tier={p.tier} lang={lang} />}
      </span>
      <span className="shrink-0 font-mono text-[12px] tabular-nums text-ink-2">
        {isNum(p.inputPerMillion) ? usd(p.inputPerMillion) : '—'}
        <span className="px-1 text-meta">/</span>
        {isNum(p.outputPerMillion) ? usd(p.outputPerMillion) : '—'}
        <span className="sr-only"> {tx(ui.articles.perMillion, lang)}</span>
      </span>
    </li>
  )
}

function ArticleCard({ a, lang, onOpen }: { a: Article; lang: Lang; onOpen: () => void }) {
  const title = pick(a.title, lang)
  const summary = pick(a.summary, lang)
  const est = a.cost.estimatedRunCostUsd
  return (
    <article
      id={domId('article', a.id)}
      className="surface-card group relative flex h-full flex-col overflow-hidden rounded-[24px] p-6 md:p-8"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="meta-label">{tx(ui.articles.recipe, lang)}</span>
        {a.status === 'draft' && (
          <span className="rounded-full border border-line/[0.08] px-2 py-1 text-[11px] font-medium text-meta">
            {tx(ui.articles.draft, lang)}
          </span>
        )}
        {a.publishedAt && (
          <time dateTime={a.publishedAt} className="ml-auto font-mono text-[11px] tabular-nums text-meta">
            {formatFeedDate(a.publishedAt, langTagMap[lang])}
          </time>
        )}
      </div>

      <h3 className="mt-4 text-balance text-[20px] leading-snug font-semibold tracking-[-0.02em] text-ink">
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          className="cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card after:absolute after:inset-0 after:z-10 after:rounded-[24px] after:content-['']"
        >
          {title}
        </button>
      </h3>
      {summary && <p className="mt-2 line-clamp-3 text-pretty text-[14px] leading-relaxed text-ink-2">{summary}</p>}

      <div className="surface-well mt-6 rounded-2xl p-4">
        <RecipeLine a={a} lang={lang} />
      </div>

      {a.cost.officialPricing.length > 0 && (
        <div className="mt-6">
          <PricingGroups pricing={a.cost.officialPricing} lang={lang} size="card" />
        </div>
      )}

      <div className="mt-auto pt-6">
        {isNum(est) && (
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[12px] text-ink-2">
                {tx(ui.articles.estimate, lang)}
                <span className="rounded-full bg-[#B45309]/10 px-2 py-1 text-[10px] leading-none font-semibold tracking-[0.04em] text-[#92400E] uppercase dark:bg-[#F59E0B]/10 dark:text-[#FBBF24]">
                  {tx(ui.articles.estimateTag, lang)}
                </span>
              </p>
              <p className="mt-1 text-[11px] text-meta">{tx(ui.articles.notMeasured, lang)}</p>
            </div>
            <p className="shrink-0 font-mono text-[24px] leading-none font-medium tracking-[-0.03em] text-ink tabular-nums">
              ≈ {usd(est)}
              <span className="ml-1 font-sans text-[12px] font-normal tracking-normal text-meta">{tx(ui.articles.perRun, lang)}</span>
            </p>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between border-t border-line/[0.06] pt-4">
          <span className="text-[14px] font-medium text-ink-2 transition-colors group-hover:text-ink">
            {tx(ui.articles.read, lang)}
          </span>
          <span className="flex items-center gap-2 text-[12px] text-meta">
            {tx(ui.articles.sourcesCount, lang).replace('{n}', String(a.sources.length))}
            <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </article>
  )
}
