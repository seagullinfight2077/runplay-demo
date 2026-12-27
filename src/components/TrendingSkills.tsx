import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useLang, tx, ui, langTagMap } from '../i18n'
import type { Lang, T } from '../i18n'
import {
  REVEAL_EVENT,
  byRank,
  compactNumber,
  domId,
  formatFeedDate,
  isNum,
  safeUrl,
  type RevealDetail,
  type TrendingSkill,
} from '../wave1'
import { CopyButton, Wave1Status } from './Wave1Bits'
import { RaycastGlowCard } from './RaycastGlow'

const TOP = 24
const CATEGORY_ORDER = ['agentic', 'frontend', 'monetization']
const PLATFORM_LABEL: Record<string, string> = {
  github: 'GitHub',
  hackernews: 'Hacker News',
  huggingface: 'Hugging Face',
  devto: 'Dev.to',
}
/** Metrics shown on cards, in display order — only the ones present on an item render. */
const METRIC_ORDER = ['stars', 'points', 'likes', 'reactions', 'downloads', 'comments', 'forks']

const platformName = (p: string) => PLATFORM_LABEL[p] ?? p
const catLabel = (c: string, lang: Lang) => {
  const t = ui.skills.category[c] as T | undefined
  return t ? tx(t, lang) : c
}

export function TrendingSkills({
  skills,
  loading,
}: {
  skills: TrendingSkill[] | null
  loading: boolean
}) {
  const { lang } = useLang()
  const reduce = useReducedMotion() ?? false
  const [cat, setCat] = useState<string | null>(null)
  const [platform, setPlatform] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [revealId, setRevealId] = useState<string | null>(null)

  const ranked = useMemo(() => byRank(skills ?? []), [skills])
  const categories = useMemo(() => {
    const present = new Set(ranked.map(s => s.category).filter(Boolean))
    return [...CATEGORY_ORDER.filter(c => present.has(c)), ...[...present].filter(c => !CATEGORY_ORDER.includes(c))]
  }, [ranked])
  const platforms = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of ranked) if (s.platform) m.set(s.platform, (m.get(s.platform) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [ranked])
  const catCounts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const s of ranked) m[s.category] = (m[s.category] ?? 0) + 1
    return m
  }, [ranked])

  const filtered = useMemo(
    () => ranked.filter(s => (!cat || s.category === cat) && (!platform || s.platform === platform)),
    [ranked, cat, platform],
  )
  const visible = showAll ? filtered : filtered.slice(0, TOP)

  // ⌘K → reveal: clear filters, show all, scroll to + focus the card.
  useEffect(() => {
    const onReveal = (e: Event) => {
      const d = (e as CustomEvent<RevealDetail>).detail
      if (d?.kind !== 'skill') return
      setCat(null)
      setPlatform(null)
      setShowAll(true)
      setRevealId(d.id)
    }
    window.addEventListener(REVEAL_EVENT, onReveal)
    return () => window.removeEventListener(REVEAL_EVENT, onReveal)
  }, [])

  useEffect(() => {
    if (!revealId) return
    let tries = 0
    let raf = 0
    const go = () => {
      const el = document.getElementById(domId('skill', revealId))
      if (el && !el.closest('[inert]')) {
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
        el.focus({ preventScroll: true })
        return
      }
      if (++tries < 30) raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go)
    const clear = window.setTimeout(() => setRevealId(null), 2400)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(clear)
    }
  }, [revealId, reduce])

  if (!skills) return <Wave1Status loading={loading} />

  return (
    <div>
      <p className="mt-6 max-w-2xl text-pretty text-[15px] leading-relaxed text-ink-2">
        <span className="font-semibold text-ink">{tx(ui.skills.radarTitle, lang)}</span>
        {' — '}
        {tx(ui.skills.subtitle, lang).replace('{n}', String(ranked.length))}
      </p>

      <div className="mt-6 space-y-3">
        <PillGroup label={tx(ui.skills.categoryLabel, lang)}>
          <Pill on={cat === null} onClick={() => setCat(null)} reduce={reduce} layoutId="skill-cat">
            {tx(ui.skills.all, lang)}
            <Count n={ranked.length} />
          </Pill>
          {categories.map(c => (
            <Pill key={c} on={cat === c} onClick={() => setCat(cat === c ? null : c)} reduce={reduce} layoutId="skill-cat">
              {catLabel(c, lang)}
              <Count n={catCounts[c] ?? 0} />
            </Pill>
          ))}
        </PillGroup>
        <PillGroup label={tx(ui.skills.platformLabel, lang)}>
          <Pill on={platform === null} onClick={() => setPlatform(null)} reduce={reduce} layoutId="skill-src">
            {tx(ui.skills.allPlatforms, lang)}
          </Pill>
          {platforms.map(([p, n]) => (
            <Pill key={p} on={platform === p} onClick={() => setPlatform(platform === p ? null : p)} reduce={reduce} layoutId="skill-src">
              {platformName(p)}
              <Count n={n} />
            </Pill>
          ))}
        </PillGroup>
      </div>

      {visible.length === 0 ? (
        <p className="surface-well mt-8 rounded-2xl px-6 py-12 text-center text-[14px] text-ink-2">{tx(ui.skills.empty, lang)}</p>
      ) : (
        <ol className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visible.map(s => (
            <li key={s.id} className="min-w-0">
              <RaycastGlowCard radius={20} className="h-full">
                <SkillCard s={s} lang={lang} highlight={revealId === s.id} />
              </RaycastGlowCard>
            </li>
          ))}
        </ol>
      )}

      {filtered.length > TOP && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            aria-expanded={showAll}
            onClick={() => setShowAll(x => !x)}
            className="surface-card inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full px-8 text-[15px] font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {showAll
              ? tx(ui.skills.showTop, lang).replace('{n}', String(TOP))
              : tx(ui.skills.showAll, lang).replace('{n}', String(filtered.length))}
          </button>
        </div>
      )}
    </div>
  )
}

function Count({ n }: { n: number }) {
  return <span className="font-mono text-[11px] tabular-nums text-meta">{n}</span>
}

function PillGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <div role="group" aria-label={label} className="surface-well flex w-max items-center gap-1 rounded-full p-1">
        {children}
      </div>
    </div>
  )
}

function Pill({
  on,
  onClick,
  reduce,
  layoutId,
  children,
}: {
  on: boolean
  onClick: () => void
  reduce: boolean
  layoutId: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`relative flex min-h-10 cursor-pointer items-center whitespace-nowrap rounded-full px-4 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
        on ? 'text-ink' : 'text-ink-2 hover:text-ink'
      }`}
    >
      {on &&
        (reduce ? (
          <span className="surface-thumb absolute inset-0 rounded-full" />
        ) : (
          <motion.span
            layoutId={layoutId}
            className="surface-thumb absolute inset-0 rounded-full"
            transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
          />
        ))}
      <span className="relative z-10 flex items-center gap-2">{children}</span>
    </button>
  )
}

function SkillCard({ s, lang, highlight }: { s: TrendingSkill; lang: Lang; highlight: boolean }) {
  const locale = langTagMap[lang]
  const url = safeUrl(s.url)
  const metrics = METRIC_ORDER.filter(k => isNum(s.metrics?.[k])).slice(0, 3)
  const score = s.ranking?.score
  return (
    <article
      id={domId('skill', s.id)}
      tabIndex={-1}
      className={`surface-card group relative flex h-full flex-col overflow-hidden rounded-[20px] p-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        highlight ? 'ring-2 ring-accent/60' : ''
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="font-mono text-[12px] tabular-nums text-meta">#{String(s.rank).padStart(2, '0')}</span>
        <span className="meta-label inline-flex min-w-0 items-center gap-2">
          <span className="h-[5px] w-[5px] shrink-0 rounded-full bg-quiet" aria-hidden="true" />
          <span className="truncate">{platformName(s.platform)}</span>
        </span>
        {s.category && (
          <span className="ml-auto shrink-0 rounded-full border border-line/[0.08] px-2 py-1 text-[11px] font-medium text-ink-2">
            {catLabel(s.category, lang)}
          </span>
        )}
      </div>

      <h3 className="mt-4 text-[16px] leading-snug font-semibold tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-sm transition-colors hover:text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {s.title}
            <span className="sr-only"> {tx(ui.wave1.opensNewTab, lang)}</span>
          </a>
        ) : (
          s.title
        )}
      </h3>
      {s.summary && <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-ink-2">{s.summary}</p>}

      {(metrics.length > 0 || isNum(score)) && (
        <dl className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          {isNum(score) && (
            <div className="flex items-baseline gap-1">
              <dt className="sr-only">{tx(ui.skills.velocity, lang)}</dt>
              <dd className="font-mono text-[18px] leading-none font-medium tracking-[-0.02em] text-ink tabular-nums">
                {compactNumber(score, locale)}
              </dd>
              <span className="text-[11px] text-meta" aria-hidden="true">
                {tx(ui.skills.perDay, lang)}
              </span>
            </div>
          )}
          {metrics.map(k => {
            const label = ui.skills.metric[k] as T | undefined
            return (
              <div key={k} className="flex items-baseline gap-1">
                <dt className="order-2 text-[11px] text-meta">{label ? tx(label, lang) : k}</dt>
                <dd className="font-mono text-[12px] tabular-nums text-ink-2">{compactNumber(s.metrics![k]!, locale)}</dd>
              </div>
            )
          })}
        </dl>
      )}

      <div className="mt-auto flex items-center justify-between gap-3 pt-6">
        <div className="min-w-0">
          <p className="truncate text-[11px] text-meta">{s.source?.name ?? ''}</p>
          {s.publishedDate && (
            <time dateTime={s.publishedDate} className="font-mono text-[11px] tabular-nums text-meta">
              {formatFeedDate(s.publishedDate, locale)}
            </time>
          )}
        </div>
        {s.skillMd && <CopyButton text={s.skillMd} label={ui.wave1.copySkill} className="relative z-10" />}
      </div>
    </article>
  )
}
