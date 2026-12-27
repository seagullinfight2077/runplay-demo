import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import { useLang, tx, ui, langTagMap } from '../i18n'
import type { Lang } from '../i18n'
import { feedLang, focusWhenInteractive, formatFeedDate, isNum, isVerifiedOfficial, pick, pickSections, safeUrl, usd, type Article, type ToolPricing } from '../wave1'
import { CopyButton, ExternalLink, Paragraphs } from './Wave1Bits'
import { PricingGroups, RecipeLine, TierBadge } from './ArticlesSection'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * Article Reader: modal dialog with focus trap, Escape / backdrop close, focus
 * restore, and its own scroll container (the page behind is locked + inert by
 * App). Reduced motion → plain cross-fade.
 */
export function ArticleReader({
  article,
  onClose,
  onExitComplete,
}: {
  article: Article | null
  onClose: () => void
  onExitComplete: () => void
}) {
  const { lang } = useLang()
  const reduce = useReducedMotion() ?? false
  const panelRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  const lastArticle = useRef<Article | null>(null)
  const open = article !== null
  // Keep the last article rendered through the exit animation.
  const a = article ?? lastArticle.current
  useEffect(() => {
    if (article) lastArticle.current = article
  }, [article])

  useEffect(() => {
    if (!open) return
    const el = document.activeElement
    returnTo.current = el instanceof HTMLElement && el !== document.body ? el : null

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (e.isComposing || e.keyCode === 229) return
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab' || !panelRef.current) return
      const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        n => n.offsetParent !== null || n === document.activeElement,
      )
      if (nodes.length === 0) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      const activeEl = document.activeElement
      if (!panelRef.current.contains(activeEl)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && activeEl === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && activeEl === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    const raf = requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true })
    })
    return () => {
      window.removeEventListener('keydown', onKey)
      cancelAnimationFrame(raf)
    }
  }, [open, onClose])

  // New article → start at the top of the reader.
  useEffect(() => {
    if (article) scrollRef.current?.scrollTo({ top: 0 })
  }, [article])

  const handleExit = () => {
    const target = returnTo.current
    returnTo.current = null
    // Only restore to elements still on the page (a ⌘K origin restores itself).
    if (target?.isConnected) focusWhenInteractive(() => target)
    onExitComplete()
  }

  return (
    <AnimatePresence onExitComplete={handleExit}>
      {open && a && (
        <>
          <motion.div
            key="reader-backdrop"
            aria-hidden="true"
            className="fixed inset-0 z-[60] bg-black/25 backdrop-blur-sm dark:bg-black/65"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.15 : 0.25 }}
            onClick={onClose}
          />
          <div className="pointer-events-none fixed inset-0 z-[61] flex items-end justify-center md:items-center md:p-8">
            <motion.div
              key="reader-panel"
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="reader-title"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.985 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.99 }}
              transition={reduce ? { duration: 0.15 } : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="surface-stage pointer-events-auto flex h-[calc(100dvh-48px)] w-full max-w-[800px] flex-col overflow-hidden rounded-t-[24px] bg-card md:h-auto md:max-h-[calc(100dvh-64px)] md:rounded-[24px]"
            >
              <ReaderBody a={a} lang={lang} onClose={onClose} scrollRef={scrollRef} />
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  )
}

function ReaderBody({
  a,
  lang,
  onClose,
  scrollRef,
}: {
  a: Article
  lang: Lang
  onClose: () => void
  scrollRef: React.RefObject<HTMLDivElement | null>
}) {
  const title = pick(a.title, lang)
  const summary = pick(a.summary, lang)
  const takeaway = pick(a.takeaway, lang)
  const notes = pick(a.cost.notes, lang)
  const skillMd = pick(a.skillMd, lang)
  const sections = pickSections(a, lang)
  const sources = a.sources.filter(s => safeUrl(s.url))
  const locale = langTagMap[lang]

  return (
    <>
      {/* Top bar */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line/[0.06] px-4 md:px-6">
        <span className="flex min-w-0 items-center gap-2">
          <span className="meta-label">{tx(ui.articles.eyebrow, lang)}</span>
          {a.status === 'draft' && (
            <span className="rounded-full border border-line/[0.08] px-2 py-1 text-[11px] font-medium text-meta">
              {tx(ui.articles.draft, lang)}
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={onClose}
          data-autofocus
          aria-label={tx(ui.aria.close, lang)}
          className="-mr-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable article */}
      <div
        ref={scrollRef}
        tabIndex={0}
        role="region"
        aria-labelledby="reader-title"
        className="soft-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <article className="px-4 pt-6 pb-12 md:px-12 md:pt-8">
          {a.publishedAt && (
            <time dateTime={a.publishedAt} className="font-mono text-[12px] tabular-nums text-meta">
              {formatFeedDate(a.publishedAt, locale)}
            </time>
          )}
          <h2 id="reader-title" className="mt-2 text-balance text-[26px] leading-tight font-semibold tracking-[-0.025em] text-ink md:text-[32px]">
            {title}
          </h2>
          {summary && <p className="mt-4 text-pretty text-[17px] leading-relaxed text-ink-2">{summary}</p>}

          <div className="surface-well mt-6 rounded-2xl p-4">
            <p className="meta-label mb-2">{tx(ui.articles.recipe, lang)}</p>
            <RecipeLine a={a} lang={lang} clamp={false} />
          </div>

          {/* Sections */}
          <div className="mt-8 space-y-8">
            {sections.map((s, i) => (
              <section key={i}>
                <h3 className="text-[19px] leading-snug font-semibold tracking-[-0.015em] text-ink">{s.heading}</h3>
                <div className="mt-3 space-y-4">
                  <Paragraphs text={s.body} className="text-pretty text-[15px] leading-[1.75] text-ink-2" />
                </div>
              </section>
            ))}
          </div>

          {takeaway && (
            <div className="mt-8 rounded-2xl border border-line/[0.08] p-6">
              <p className="meta-label">{tx(ui.reader.takeaway, lang)}</p>
              <p className="mt-2 text-pretty text-[16px] leading-relaxed font-medium text-ink">{takeaway}</p>
            </div>
          )}

          {/* Official pricing (only verified_official rows carry the "verified" label) */}
          {(a.cost.officialPricing.length > 0 || (a.cost.officialToolPricing?.length ?? 0) > 0) && (
            <section className="mt-12">
              <PricingGroups pricing={a.cost.officialPricing} lang={lang} size="reader" />
              {(a.cost.officialToolPricing?.length ?? 0) > 0 && (
                <ul className="mt-4 space-y-2">
                  {a.cost.officialToolPricing!.map(t => (
                    <ToolRow key={t.key ?? t.name} t={t} lang={lang} />
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Cost scenarios (estimates) */}
          {a.cost.scenarios.length > 0 && (
            <section className="mt-12">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[17px] font-semibold text-ink">{tx(ui.reader.scenarios, lang)}</h3>
                <span className="rounded-full bg-[#B45309]/10 px-2 py-1 text-[10px] leading-none font-semibold tracking-[0.04em] text-[#92400E] uppercase dark:bg-[#F59E0B]/10 dark:text-[#FBBF24]">
                  {tx(ui.articles.estimateTag, lang)}
                </span>
              </div>
              <p className="mt-1 text-[13px] text-meta">{tx(ui.reader.scenariosNote, lang)}</p>
              <div className="soft-scroll mt-4 overflow-x-auto overscroll-x-contain rounded-2xl border border-line/[0.08]">
                <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
                  <thead className="bg-studio text-[11px] font-medium tracking-[0.06em] text-meta uppercase">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">{tx(ui.reader.thModel, lang)}</th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">{tx(ui.reader.thTokens, lang)}</th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">{tx(ui.reader.thRuns, lang)}</th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">{tx(ui.reader.thPerRun, lang)}</th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">{tx(ui.reader.thTotal, lang)}</th>
                      <th scope="col" className="px-4 py-3 font-medium">{tx(ui.reader.thStatus, lang)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.cost.scenarios.map((s, i) => (
                      <tr key={i} className="border-t border-line/[0.06] align-top">
                        <th scope="row" className="px-4 py-3 font-medium text-ink">
                          <span className="flex flex-wrap items-center gap-2">
                            <span>{s.model}</span>
                            {s.tier && <TierBadge tier={s.tier} lang={lang} />}
                          </span>
                          {s.formula && (
                            <span className="mt-1 block font-mono text-[11px] font-normal text-meta [overflow-wrap:anywhere]">
                              <span className="sr-only">{tx(ui.reader.thFormula, lang)}: </span>
                              {s.formula}
                            </span>
                          )}
                        </th>
                        <td className="px-4 py-3 text-right font-mono whitespace-nowrap tabular-nums text-ink-2">
                          {isNum(s.inputTokens) ? s.inputTokens.toLocaleString(locale) : '—'} / {isNum(s.outputTokens) ? s.outputTokens.toLocaleString(locale) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-2">{isNum(s.runs) ? s.runs : '—'}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                          {isNum(s.estimatedRunCostUsd) ? usd(s.estimatedRunCostUsd) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                          {isNum(s.estimatedTotalUsd) ? usd(s.estimatedTotalUsd) : '—'}
                        </td>
                        <td className="px-4 py-3 text-[12px] text-meta">
                          {s.status === 'estimate' ? tx(ui.articles.estimateTag, lang) : (s.status ?? '—')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {notes && <p className="mt-3 text-pretty text-[12px] leading-relaxed text-meta">{notes}</p>}
            </section>
          )}

          {/* Verified sources */}
          {sources.length > 0 && (
            <section className="mt-12">
              <h3 className="text-[17px] font-semibold text-ink">{tx(ui.reader.sources, lang)}</h3>
              <ol className="mt-3 divide-y divide-line/[0.06] border-y border-line/[0.06]">
                {sources.map((s, i) => {
                  const kind = s.kind ? ui.reader.sourceKind[s.kind] : undefined
                  return (
                    <li key={`${s.url}-${i}`} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-4">
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-meta sm:w-24">
                        {s.publishedDate ?? (kind ? tx(kind, lang) : '')}
                      </span>
                      <ExternalLink
                        href={s.url}
                        className="min-w-0 text-[14px] font-medium text-ink underline decoration-line/20 underline-offset-4 [overflow-wrap:anywhere] hover:decoration-line/60"
                      >
                        {s.title}
                        <span className="sr-only"> {tx(ui.wave1.opensNewTab, lang)}</span>
                      </ExternalLink>
                    </li>
                  )
                })}
              </ol>
            </section>
          )}

          {/* SKILL.md */}
          {skillMd && (
            <section className="mt-12">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[17px] font-semibold text-ink">{tx(ui.reader.skill, lang)}</h3>
                  <p className="mt-1 text-[13px] text-meta">{tx(ui.reader.skillHint, lang)}</p>
                </div>
                <CopyButton text={skillMd} label={ui.wave1.copySkill} variant="solid" />
              </div>
              <pre className="soft-scroll surface-well mt-4 max-h-[320px] overflow-auto overscroll-contain rounded-2xl p-4 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-ink-2 [overflow-wrap:anywhere]">
                {skillMd}
              </pre>
            </section>
          )}
        </article>
      </div>
    </>
  )
}

/** Tool line: name + price/discount, with the feed's localized qualification beside it. */
function ToolRow({ t, lang }: { t: ToolPricing; lang: Lang }) {
  const desc = feedLang(lang) === 'zh-TW' ? (t.descriptionZh ?? t.description) : t.description
  return (
    <li className="surface-well rounded-2xl px-4 py-3 text-[13px] text-ink-2">
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-[12px] text-meta">{tx(isVerifiedOfficial(t.status) ? ui.reader.toolPricing : ui.reader.tool, lang)}</span>
        <span className="font-medium text-ink">{t.name}</span>
        {isNum(t.discount) && (
          <span className="font-mono tabular-nums text-ink">
            {tx(ui.reader.discount, lang).replace('{n}', String(Math.round(t.discount * 100)))}
          </span>
        )}
        {isNum(t.priceUsd) && (
          <span className="font-mono tabular-nums text-ink">
            {usd(t.priceUsd)}
            {t.unit ? ` ${t.unit}` : ''}
          </span>
        )}
      </p>
      {desc && <p className="mt-1 text-pretty text-[12px] leading-relaxed text-meta">{desc}</p>}
    </li>
  )
}
