import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useLang, tx, ui, langTagMap } from '../i18n'
import type { T } from '../i18n'
import { formatDate } from '../data'
import {
  formatFeedDate,
  LABS,
  REVEAL_EVENT,
  byPublishedDesc,
  domId,
  labOf,
  safeUrl,
  useWave1,
  type Lab,
  type ModelUpdate,
  type RevealDetail,
} from '../wave1'
import { ArrowUpRight } from 'lucide-react'
import { SectionHead, Wave1Status } from './Wave1Bits'
import { usePointerGlow } from './RaycastGlow'

const TOP = 10

const LAB_LABEL: Record<Lab, T> = {
  all: ui.updates.all,
  anthropic: { en: 'Anthropic', 'zh-tw': 'Anthropic', es: 'Anthropic' },
  openai: { en: 'OpenAI', 'zh-tw': 'OpenAI', es: 'OpenAI' },
  google: { en: 'Google', 'zh-tw': 'Google', es: 'Google' },
  xai: { en: 'xAI', 'zh-tw': 'xAI', es: 'xAI' },
  open: ui.updates.openSource,
}

export function ModelUpdatesRadar() {
  const { lang } = useLang()
  const reduce = useReducedMotion() ?? false
  const { feed, loading } = useWave1()
  const [lab, setLab] = useState<Lab>('all')
  const [expanded, setExpanded] = useState(false)
  const [revealId, setRevealId] = useState<string | null>(null)
  const { onPointerMove } = usePointerGlow()

  const sorted = useMemo(() => byPublishedDesc(feed?.modelUpdates ?? []), [feed])
  const counts = useMemo(() => {
    const c: Record<Lab, number> = { all: sorted.length, anthropic: 0, openai: 0, google: 0, xai: 0, open: 0 }
    for (const u of sorted) {
      const l = labOf(u.provider)
      if (l) c[l]++
    }
    return c
  }, [sorted])
  const filtered = useMemo(() => (lab === 'all' ? sorted : sorted.filter(u => labOf(u.provider) === lab)), [sorted, lab])
  const visible = expanded ? filtered : filtered.slice(0, TOP)

  // ⌘K → reveal a specific update: clear filters, expand if needed, scroll + focus its row.
  useEffect(() => {
    const onReveal = (e: Event) => {
      const d = (e as CustomEvent<RevealDetail>).detail
      if (d?.kind !== 'update') return
      const idx = sorted.findIndex(u => u.id === d.id)
      if (idx < 0) return
      setLab('all')
      if (idx >= TOP) setExpanded(true)
      setRevealId(d.id)
    }
    window.addEventListener(REVEAL_EVENT, onReveal)
    return () => window.removeEventListener(REVEAL_EVENT, onReveal)
  }, [sorted])

  useEffect(() => {
    if (!revealId) return
    let tries = 0
    let raf = 0
    const go = () => {
      const el = document.getElementById(domId('update', revealId))
      if (el && !el.closest('[inert]')) {
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
        el.focus({ preventScroll: true })
        return
      }
      if (++tries < 20) raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go)
    const clear = window.setTimeout(() => setRevealId(null), 2400)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(clear)
    }
  }, [revealId, reduce])

  const locale = langTagMap[lang]

  return (
    <section id="updates" aria-labelledby="updates-title" className="px-4 py-24 md:px-6 md:py-28">
      <div className="mx-auto max-w-[1200px]">
        <SectionHead eyebrow={tx(ui.updates.eyebrow, lang)} title={tx(ui.updates.title, lang)} titleId="updates-title">
          {feed && (
            <p className="mt-4 text-pretty text-[17px] leading-relaxed text-ink-2 md:text-lg">
              {tx(ui.updates.subtitle, lang).replace('{n}', String(sorted.length))}
            </p>
          )}
        </SectionHead>

        {!feed ? (
          <Wave1Status loading={loading} />
        ) : (
          <>
            <div className="mt-8 flex flex-col gap-3 md:mt-12 md:flex-row md:items-center md:justify-between">
              <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                <div
                  role="group"
                  aria-label={tx(ui.updates.filterLabel, lang)}
                  className="surface-well flex w-max items-center gap-1 rounded-full p-1"
                >
                  {LABS.map(l => {
                    const on = lab === l
                    return (
                      <button
                        key={l}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setLab(l)}
                        title={l === 'open' ? tx(ui.updates.openSourceHint, lang) : undefined}
                        className={`relative flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                          on ? 'text-ink' : 'text-ink-2 hover:text-ink'
                        }`}
                      >
                        {on &&
                          (reduce ? (
                            <span className="surface-thumb absolute inset-0 rounded-full" />
                          ) : (
                            <motion.span
                              layoutId="lab-pill"
                              className="surface-thumb absolute inset-0 rounded-full"
                              transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
                            />
                          ))}
                        <span className="relative z-10">{tx(LAB_LABEL[l], lang)}</span>
                        <span className="relative z-10 font-mono text-[11px] tabular-nums text-meta">{counts[l]}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
              {feed.generatedAt && (
                <p className="font-mono text-[12px] tabular-nums text-meta">
                  {tx(ui.wave1.updated, lang).replace('{d}', formatDate(feed.generatedAt, locale, true))}
                </p>
              )}
            </div>
            {lab === 'open' && <p className="mt-3 text-[13px] text-meta">{tx(ui.updates.openSourceHint, lang)}</p>}

            <div
              onPointerMove={onPointerMove}
              className="rc-host mt-6"
            >
              <div className="rc-glow h-full" style={{ borderRadius: 20 }}>
                <div className="surface-card overflow-hidden rounded-[20px]">
                  {visible.length === 0 ? (
                    <p className="px-6 py-12 text-center text-[14px] text-ink-2">{tx(ui.updates.empty, lang)}</p>
                  ) : (
                    <ol aria-label={tx(ui.updates.listLabel, lang)}>
                      {visible.map(u => (
                        <UpdateRow key={u.id} u={u} locale={locale} highlight={revealId === u.id} />
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </div>

            {filtered.length > TOP && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(x => !x)}
                  className="surface-card inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full px-8 text-[15px] font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {expanded
                    ? tx(ui.updates.collapse, lang).replace('{n}', String(TOP))
                    : tx(ui.updates.showAll, lang).replace('{n}', String(filtered.length))}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

function UpdateRow({ u, locale, highlight }: { u: ModelUpdate; locale: string; highlight: boolean }) {
  const { lang } = useLang()
  const url = safeUrl(u.url)
  const date = u.publishedDate
  return (
    <li
      id={domId('update', u.id)}
      tabIndex={-1}
      className={`group/row relative border-b border-line/[0.06] transition-colors last:border-b-0 focus:outline-none focus-visible:bg-studio ${
        highlight ? 'bg-studio' : 'hover:bg-studio/70'
      }`}
    >
      <div className="grid grid-cols-1 gap-2 px-4 py-4 md:grid-cols-[96px_152px_minmax(0,1fr)] md:gap-6 md:px-6">
        <div className="flex min-w-0 items-center gap-2 md:block">
          <time dateTime={date} className="font-mono text-[12px] tabular-nums text-meta">
            {formatFeedDate(date, locale)}
          </time>
          <span className="truncate text-[12px] font-semibold text-ink md:hidden">· {u.provider}</span>
        </div>
        <div className="hidden min-w-0 flex-col gap-1 md:flex">
          <span className="truncate text-[13px] font-semibold text-ink">{u.provider}</span>
          {u.source?.name && <span className="truncate text-[12px] text-meta">{u.source.name}</span>}
        </div>
        <div className="min-w-0">
          <h3 className="text-[15px] leading-snug font-semibold tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm transition-colors hover:text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent after:absolute after:inset-0 after:content-['']"
              >
                {u.title}
                <span className="sr-only"> {tx(ui.wave1.opensNewTab, lang)}</span>
              </a>
            ) : (
              u.title
            )}
          </h3>
          {u.summary && <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-2">{u.summary}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {u.source?.name && (
              <span className="surface-well rounded-full px-2 py-1 text-[11px] font-medium text-ink-2 md:hidden">
                {u.source.name}
              </span>
            )}
            {u.source?.official && (
              <span className="rounded-full border border-line/[0.08] px-2 py-1 text-[11px] font-medium text-meta">
                {tx(ui.wave1.official, lang)}
              </span>
            )}
            {url && (
              <span aria-hidden="true" className="ml-auto hidden items-center gap-1 text-[12px] font-medium text-meta transition-colors group-hover/row:text-ink md:inline-flex">
                {tx(ui.updates.read, lang)}
                <ArrowUpRight size={14} />
              </span>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}
