import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Star, FileCheck2, TrendingUp, Play, Pause, Sparkles } from 'lucide-react'
import { tx, ui, langTagMap } from '../i18n'
import type { Lang, T } from '../i18n'
import { simContent } from '../data'
import type { Exhibit } from '../data'
import { normalizeCurrency, normalizeDurationSeconds, formatDuration } from '../validation'

export type SimPhase = 'idle' | 'running' | 'done'

interface SimProps {
  exhibit: Exhibit
  vars: Record<string, string>
  lang: Lang
  phase: SimPhase
  /** Number of pipeline steps lit so far (0–4). */
  lit: number
}

const fill = (t: T, lang: Lang, map: Record<string, string>) =>
  tx(t, lang).replace(/\{(\w+)\}/g, (_, k: string) => map[k] ?? '')

const rowIn = {
  initial: { opacity: 0, y: 10, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  transition: { type: 'spring' as const, stiffness: 260, damping: 24 },
}

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return Math.abs(h)
}

export function LiveSimulator(props: SimProps) {
  const { exhibit, phase, lang } = props
  if (phase === 'idle') {
    return (
      <div className="flex h-full min-w-0 flex-col items-center justify-center gap-3 px-4 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-[0_2px_12px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.06]">
          <Sparkles size={18} className="text-accent" aria-hidden="true" />
        </span>
        <p className="max-w-[32ch] text-pretty text-[14px] leading-relaxed text-ink-2">{tx(ui.console.outputEmpty, lang)}</p>
      </div>
    )
  }
  if (exhibit.id === 1) return <RepoFeed {...props} />
  if (exhibit.id === 2) return <Ledger {...props} />
  return <AudioBrief {...props} />
}

/* ── Workflow 01: GitHub → Skill ─────────────────────────────── */

function RepoFeed({ vars, lang, phase, lit }: SimProps) {
  const language = vars.language?.trim() ?? ''
  const focus = vars.focus?.trim() ?? ''
  const timeframe = vars.timeframe?.trim() ?? ''
  const slugBase = focus
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const slug = slugBase.length >= 2 ? slugBase.slice(0, 24) : 'ai'
  const seed = hash(`${language}|${focus}`)
  const visible = phase === 'done' ? 3 : Math.min(lit, 3)

  return (
    <div className="min-w-0 space-y-2.5">
      <div className="flex min-w-0 flex-wrap items-center gap-2 text-[12px] font-medium text-ink-2">
        <TrendingUp size={14} className="shrink-0 text-accent" aria-hidden="true" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {tx(ui.sim.trending, lang)} · {language}
          {timeframe && ` · ${timeframe}`}
        </span>
      </div>
      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {simContent.repos.slice(0, visible).map((r, i) => {
            const stars = (r.stars * (0.85 + ((seed >> (i * 3)) % 30) / 100)).toFixed(1)
            return (
              <motion.li
                key={`${r.owner}-${slug}`}
                {...rowIn}
                className="min-w-0 rounded-xl border border-black/[0.06] bg-white p-3 shadow-[0_1px_6px_rgba(0,0,0,0.03)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate font-mono text-[13px] font-medium text-ink">
                    <span className="text-ink-2">{r.owner}/</span>
                    {slug}-{r.suffix}
                  </p>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[rgba(16,185,129,0.12)] px-2 py-0.5 text-[11.5px] font-semibold text-[#047857] tabular-nums">
                    {r.velocity} ★{tx(ui.sim.perWeek, lang)}
                  </span>
                </div>
                <p className="mt-1 min-w-0 text-pretty text-[13px] leading-snug text-ink-2 [overflow-wrap:anywhere]">{fill(r.desc, lang, { focus })}</p>
                <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                    {language}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Star size={12} aria-hidden="true" />
                    {stars}k <span className="sr-only">{tx(ui.sim.stars, lang)}</span>
                  </span>
                </div>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
      <AnimatePresence>
        {phase === 'done' && (
          <motion.div {...rowIn} className="flex justify-end">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(0,113,227,0.08)] px-3 py-1 text-[12px] font-semibold text-accent-ink ring-1 ring-inset ring-[rgba(0,113,227,0.2)]">
              <FileCheck2 size={13} aria-hidden="true" />
              {tx(ui.sim.skillReady, lang)}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ── Workflow 02: Invoices → Sheet ───────────────────────────── */

function Ledger({ vars, lang, phase, lit }: SimProps) {
  const requested = normalizeCurrency(vars.currency) ?? 'USD'
  const demoRate = simContent.rates[requested]
  // Valid ISO codes without an illustrative demo rate are shown in USD (never a fake 1:1 rate)
  const code = demoRate ? requested : 'USD'
  const rate = demoRate ?? 1
  const source = vars.source?.trim() || ''
  const tag = langTagMap[lang]

  const money = useMemo(() => {
    try {
      const f = new Intl.NumberFormat(tag, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
      return (n: number) => f.format(n)
    } catch {
      const f = new Intl.NumberFormat(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      return (n: number) => `${code} ${f.format(n)}`
    }
  }, [tag, code])
  const date = useMemo(() => new Intl.DateTimeFormat(tag, { month: 'short', day: 'numeric' }), [tag])

  const rows = simContent.ledger
  const visible = phase === 'done' ? rows.length : [0, 2, 4, 5][Math.min(lit, 3)]
  const total = rows.reduce((s, r) => s + r.usd * rate, 0)

  return (
    <div className="min-w-0 space-y-2.5">
      <p className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-[12px] font-medium text-ink-2">
        {source && (
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {tx(ui.sim.source, lang)}: <span className="text-ink">{source}</span>
          </span>
        )}
        <span className="min-w-0 tabular-nums [overflow-wrap:anywhere]">
          {demoRate
            ? `${tx(ui.sim.rate, lang)}: 1 USD = ${rate} ${code}`
            : tx(ui.sim.noRate, lang).replace('{code}', requested)}
        </span>
      </p>
      <div className="overflow-hidden rounded-xl border border-black/[0.06] bg-white">
        <table className="w-full table-fixed text-[13px]">
          <thead className="bg-studio/70 text-left text-[11.5px] font-semibold text-ink-2">
            <tr>
              <th scope="col" className="w-[22%] px-3 py-2 font-semibold">{tx(ui.sim.colDate, lang)}</th>
              <th scope="col" className="w-[28%] px-3 py-2 font-semibold">{tx(ui.sim.colVendor, lang)}</th>
              <th scope="col" className="hidden w-[24%] px-3 py-2 font-semibold sm:table-cell">{tx(ui.sim.colCategory, lang)}</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">{tx(ui.sim.colAmount, lang)}</th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {rows.slice(0, visible).map(r => (
                <motion.tr key={r.vendor} {...rowIn} className="border-t border-black/[0.05]">
                  <td className="truncate px-3 py-2 text-ink-2 tabular-nums">{date.format(new Date(2026, 11, r.day))}</td>
                  <td className="truncate px-3 py-2 font-medium text-ink">
                    {r.vendor}
                    <span className="block truncate text-[11.5px] font-normal text-ink-2 sm:hidden">{tx(r.cat, lang)}</span>
                  </td>
                  <td className="hidden truncate px-3 py-2 sm:table-cell">
                    <span className="rounded-full bg-studio px-2 py-0.5 text-[11.5px] font-medium text-ink">{tx(r.cat, lang)}</span>
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-ink tabular-nums">{money(r.usd * rate)}</td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
          <AnimatePresence>
            {phase === 'done' && (
              <motion.tfoot {...rowIn}>
                <tr className="border-t border-black/[0.08] bg-[rgba(0,113,227,0.05)]">
                  <th scope="row" colSpan={2} className="px-3 py-2.5 text-left text-[13px] font-semibold text-ink sm:hidden">
                    {tx(ui.sim.monthlyTotal, lang)}
                  </th>
                  <th scope="row" colSpan={3} className="hidden px-3 py-2.5 text-left text-[13px] font-semibold text-ink sm:table-cell">
                    {tx(ui.sim.monthlyTotal, lang)}
                  </th>
                  <td className="px-3 py-2.5 text-right text-[14px] font-semibold text-accent-ink tabular-nums">{money(total)}</td>
                </tr>
              </motion.tfoot>
            )}
          </AnimatePresence>
        </table>
      </div>
    </div>
  )
}

/* ── Workflow 03: Newsletters → Audio Brief ──────────────────── */

const BARS = 36

function AudioBrief({ vars, lang, phase, lit }: SimProps) {
  // Duration is validated before Run; the label is always derived from normalized seconds.
  const totalSec = normalizeDurationSeconds(vars.duration) ?? 300
  const durationLabel = formatDuration(totalSec, lang)

  const chapters = useMemo(() => {
    const sources = (vars.sources || '')
      .split(/[,，、;；]/)
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, 3)
    const list = sources.map(source => ({
      title: fill(simContent.chapterSource, lang, { source }),
      snippet: fill(simContent.chapterSnippet, lang, { source }),
    }))
    list.push({
      title: tx(simContent.chapterWrap, lang),
      snippet: fill(simContent.chapterWrapSnippet, lang, { duration: durationLabel }),
    })
    // Allocate time: wrap-up gets a smaller share
    const weights = list.map((_, i) => (i === list.length - 1 ? 0.6 : 1))
    const sum = weights.reduce((a, b) => a + b, 0)
    let acc = 0
    return list.map((c, i) => {
      const start = acc
      acc += (weights[i] / sum) * totalSec
      return { ...c, start: Math.round(start) }
    })
  }, [vars.sources, lang, durationLabel, totalSec])

  const [pos, setPos] = useState(0)
  const [playing, setPlaying] = useState(false)
  const last = useRef(0)
  const posRef = useRef(0)
  const resumeOnVisible = useRef(false)

  // Pause while the tab is hidden; resync the clock (no jump) when it returns.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        setPlaying(p => {
          resumeOnVisible.current = p
          return false
        })
      } else if (resumeOnVisible.current) {
        resumeOnVisible.current = false
        last.current = performance.now()
        setPlaying(true)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])
  useEffect(() => {
    posRef.current = pos
  }, [pos])

  useEffect(() => {
    setPos(p => Math.min(p, totalSec))
  }, [totalSec])

  useEffect(() => {
    if (phase !== 'done') {
      setPlaying(false)
      setPos(0)
    }
  }, [phase])

  useEffect(() => {
    if (!playing) return
    let raf = 0
    last.current = performance.now()
    const tick = (now: number) => {
      const dt = (now - last.current) / 1000
      last.current = now
      const n = Math.min(posRef.current + dt, totalSec)
      posRef.current = n
      setPos(n)
      if (n >= totalSec) setPlaying(false)
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, totalSec])

  const activeChapter = chapters.reduce((a, c, i) => (pos >= c.start ? i : a), 0)
  const progress = totalSec ? pos / totalSec : 0
  const visibleChapters = phase === 'done' ? chapters.length : Math.min(lit, chapters.length)
  const live = phase === 'running' || playing
  const ready = phase === 'done'

  const heights = useMemo(() => {
    const seed = hash(vars.sources || 'brief')
    return Array.from({ length: BARS }, (_, i) => 0.25 + (((seed >> (i % 24)) + i * 37) % 70) / 100)
  }, [vars.sources])

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  return (
    <div className="min-w-0 space-y-3">
      <div className="min-w-0 rounded-xl border border-black/[0.06] bg-white p-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!ready}
            onClick={() => {
              if (pos >= totalSec) setPos(0)
              setPlaying(p => !p)
            }}
            aria-label={tx(playing ? ui.sim.pause : ui.sim.play, lang)}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-accent to-[#4F46E5] text-white shadow-[0_6px_16px_-6px_rgba(0,113,227,0.6)] transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-40"
          >
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} className="translate-x-[1px]" aria-hidden="true" />}
          </button>
          <div
            role="img"
            aria-label={tx(ui.sim.waveform, lang)}
            className={`flex h-10 min-w-0 flex-1 items-center gap-[3px] ${live ? 'wave-live' : ''}`}
          >
            {heights.map((h, i) => (
              <span
                key={i}
                className={`wave-bar h-full flex-1 rounded-full transition-colors duration-300 ${
                  i / BARS <= progress && ready ? 'bg-accent' : live ? 'bg-[#6366F1]/55' : 'bg-black/[0.12]'
                }`}
                style={{ ['--h' as string]: h, animationDelay: `${(i % 9) * -0.12}s` }}
              />
            ))}
          </div>
        </div>
        <div className="mt-1.5 flex items-center gap-3">
          <span className="w-10 text-[12px] text-ink-2 tabular-nums">{mmss(pos)}</span>
          <input
            type="range"
            min={0}
            max={totalSec}
            step={1}
            value={Math.round(pos)}
            disabled={!ready}
            onChange={e => setPos(Number(e.target.value))}
            aria-label={tx(ui.sim.seek, lang)}
            aria-valuetext={`${mmss(pos)} ${tx(ui.sim.of, lang)} ${mmss(totalSec)}`}
            className="h-11 min-h-11 min-w-0 flex-1 cursor-pointer accent-[#0071E3] disabled:cursor-default disabled:opacity-40"
          />
          <span className="w-10 text-right text-[12px] text-ink-2 tabular-nums">{mmss(totalSec)}</span>
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[12px] font-semibold text-ink-2">{tx(ui.sim.chapters, lang)}</p>
        <ol className="space-y-1.5">
          <AnimatePresence initial={false}>
            {chapters.slice(0, visibleChapters).map((c, i) => {
              const active = ready && i === activeChapter
              return (
                <motion.li key={`${i}-${c.title}`} {...rowIn}>
                  <button
                    type="button"
                    disabled={!ready}
                    aria-current={active || undefined}
                    onClick={() => setPos(c.start)}
                    className={`block min-h-11 w-full min-w-0 cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default ${
                      active ? 'border-[rgba(0,113,227,0.3)] bg-[rgba(0,113,227,0.05)]' : 'border-black/[0.06] bg-white hover:bg-studio/60'
                    }`}
                  >
                    <span className="flex min-w-0 items-center justify-between gap-3">
                      <span className={`min-w-0 truncate text-[13px] font-semibold ${active ? 'text-accent-ink' : 'text-ink'}`}>
                        {i + 1}. {c.title}
                      </span>
                      <span className="shrink-0 text-[12px] text-ink-2 tabular-nums">{mmss(c.start)}</span>
                    </span>
                    {active && <span className="mt-0.5 block text-pretty text-[12.5px] leading-snug text-ink-2 [overflow-wrap:anywhere]">{c.snippet}</span>}
                  </button>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ol>
      </div>
    </div>
  )
}
