import { useState, useEffect, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Copy, Check, Download, ArrowUpRight, RotateCcw, Flame } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import {
  sourceColors,
  categoryI18n,
  localTitle,
  localSummary,
  formatMetric,
  isValidUrl,
  isEnriched,
  fillPrompt,
  generatePendingPrompt,
} from '../data'
import type { LiveItem, Category } from '../data'
import type { Lang } from '../i18n'
import { PromptView } from './PromptView'
import { copyText } from '../clipboard'
import { buildSkillMarkdown } from '../skillExport'

const MAX_URL = 2048

const tools = [
  { key: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/', param: 'q' },
  { key: 'claude', label: 'Claude', url: 'https://claude.ai/new', param: 'q' },
  { key: 'grok', label: 'Grok', url: 'https://grok.com/', param: 'q' },
] as const

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

export function Drawer({
  item,
  seed,
  onClose,
  onExitComplete,
}: {
  item: LiveItem | null
  /** Variable overrides carried over from Live Studio (only applied when opened with them). */
  seed?: Record<string, string> | null
  onClose: () => void
  onExitComplete: () => void
}) {
  const { lang } = useLang()
  const [copied, setCopied] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [vars, setVars] = useState<Record<string, string>>({})
  const [goal, setGoal] = useState('')
  const [seedCleared, setSeedCleared] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const copiedTimer = useRef<number | undefined>(undefined)
  const toastTimer = useRef<number | undefined>(undefined)
  const lastItem = useRef<LiveItem | null>(null)

  if (item) lastItem.current = item
  const it = item ?? lastItem.current

  const enriched = it ? isEnriched(it) : false

  useEffect(() => {
    if (!item) return
    setCopied(false)
    setToast(null)
    setGoal('')
    setSeedCleared(false)
    clearTimeout(copiedTimer.current)
    clearTimeout(toastTimer.current)
    if (isEnriched(item)) {
      const defaults: Record<string, string> = {}
      for (const v of item.remixVariables) {
        const carried = seed && Object.hasOwn(seed, v.key) ? seed[v.key] : undefined
        defaults[v.key] = carried ?? v.defaultValue[lang] ?? v.defaultValue.en ?? ''
      }
      setVars(defaults)
    } else {
      setVars({})
    }
  }, [item, lang, seed])

  const carried = !seedCleared && !!(seed && it && isEnriched(it) && Object.keys(seed).length > 0)

  useEffect(
    () => () => {
      clearTimeout(copiedTimer.current)
      clearTimeout(toastTimer.current)
    },
    [],
  )

  useEffect(() => {
    if (!item) return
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
  }, [item, onClose])

  const flash = (msg: string) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3800)
  }

  const promptText = useMemo(() => {
    if (!it) return ''
    if (enriched) {
      const template = it.remixPrompt[lang] ?? it.remixPrompt.en ?? ''
      return fillPrompt(template, vars)
    }
    return generatePendingPrompt(it, lang, goal)
  }, [it, enriched, vars, goal, lang])

  const handleCopy = async () => {
    try {
      await copyText(promptText)
      setCopied(true)
      clearTimeout(copiedTimer.current)
      copiedTimer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      flash(tx(ui.drawer.toastClipboardError, lang))
    }
  }

  const handleOpenIn = (tool: (typeof tools)[number]) => {
    const fullUrl = `${tool.url}?${tool.param}=${encodeURIComponent(promptText)}`
    if (fullUrl.length <= MAX_URL) {
      window.open(fullUrl, '_blank', 'noopener,noreferrer')
      return
    }
    const copying = copyText(promptText)
    window.open(tool.url, '_blank', 'noopener,noreferrer')
    copying.then(
      () => flash(`${tx(ui.drawer.toastLong, lang)} ${tool.label}.`),
      () => flash(tx(ui.drawer.toastClipboardError, lang)),
    )
  }

  const handleDownloadSkill = () => {
    if (!it) return
    const content = buildSkillMarkdown(it, lang, promptText)
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'SKILL.md'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    flash(tx(ui.drawer.toastDownloaded, lang))
  }

  const handleReset = () => {
    if (!it) return
    if (enriched) {
      const defaults: Record<string, string> = {}
      for (const v of it.remixVariables) {
        defaults[v.key] = v.defaultValue[lang] ?? v.defaultValue.en ?? ''
      }
      setVars(defaults)
    }
    setGoal('')
    setSeedCleared(true)
  }

  return (
    <>
      <AnimatePresence onExitComplete={onExitComplete}>
        {item && it && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="fixed inset-0 z-[60] bg-black/25 backdrop-blur-sm"
              onClick={onClose}
              aria-hidden="true"
            />

            <motion.div
              key="panel"
              ref={panelRef}
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 34, stiffness: 320 }}
              className="soft-scroll fixed inset-y-0 right-0 z-[61] w-full max-w-[600px] overflow-y-auto overscroll-contain bg-white shadow-[-24px_0_60px_-20px_rgba(0,0,0,0.18)]"
              role="dialog"
              aria-modal="true"
              aria-labelledby="drawer-title"
            >
              {/* Sticky top bar */}
              <div className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-black/[0.06] bg-white/85 px-4 backdrop-blur-xl md:px-6">
                <span className="flex items-center gap-2 truncate text-[13px] font-medium text-ink-2">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: sourceColors[it.source] }}
                    aria-hidden="true"
                  />
                  {it.source} · {tx(categoryI18n[it.category as Category], lang)}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  data-autofocus
                  className="-mr-1.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-accent"
                  aria-label={tx(ui.aria.close, lang)}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div className="px-4 pt-4 pb-10 md:px-6 md:pt-5">
                {/* Title + meta */}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <SourceBadge source={it.source} />
                    <span className="rounded-full bg-[rgba(0,113,227,0.08)] px-2.5 py-1 font-mono text-[12px] font-medium tabular-nums text-accent-ink">
                      {formatMetric(it)}
                    </span>
                    <HeatPill score={it.heatScore} />
                    {!enriched && (
                      <span className="rounded-full bg-studio px-2.5 py-1 text-[11px] font-medium text-ink-2">
                        PENDING
                      </span>
                    )}
                  </div>
                  <h2 id="drawer-title" className="mt-4 text-balance text-[26px] font-semibold leading-tight tracking-[-0.025em] text-ink md:text-[30px]">
                    {localTitle(it, lang)}
                  </h2>
                  <p className="mt-3 text-pretty text-[16px] leading-relaxed text-ink-2">{localSummary(it, lang)}</p>
                </div>

                {/* Meta grid */}
                <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-black/[0.06] bg-black/[0.06] sm:grid-cols-4">
                  {[
                    { label: ui.drawer.source, value: it.source },
                    { label: ui.drawer.author, value: it.author },
                    { label: ui.drawer.heat, value: String(it.heatScore) },
                    { label: ui.drawer.published, value: it.publishedAt.slice(0, 10) },
                  ].map((c, ci) => (
                    <div key={ci} className="min-w-0 bg-studio px-4 py-3">
                      <dt className="text-[12px] text-ink-2">{tx(c.label, lang)}</dt>
                      <dd className="mt-0.5 text-[13px] font-medium leading-snug text-ink [overflow-wrap:anywhere]">{c.value}</dd>
                    </div>
                  ))}
                </dl>

                {/* Tags */}
                {it.tags.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {it.tags.map(tag => (
                      <span key={tag} className="rounded-full bg-studio px-2.5 py-1 text-[11px] font-medium text-ink-2">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Original link */}
                {isValidUrl(it.url) && (
                  <a
                    href={it.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-black/[0.1] px-5 text-[14px] font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {tx(ui.drawer.openOriginal, lang)}
                    <ArrowUpRight size={14} className="text-ink-2" aria-hidden="true" />
                  </a>
                )}

                {/* Remix / Pending section */}
                <div className="mt-8">
                  {enriched ? (
                    <EnrichedSection
                      item={it}
                      vars={vars}
                      setVars={setVars}
                      onReset={handleReset}
                      lang={lang}
                      carried={carried}
                    />
                  ) : (
                    <PendingSection
                      goal={goal}
                      setGoal={setGoal}
                      promptText={promptText}
                      lang={lang}
                    />
                  )}
                </div>

                {/* Actions */}
                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[15px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      copied ? 'bg-[rgba(0,113,227,0.08)] text-accent-ink ring-1 ring-[rgba(0,113,227,0.22)]' : 'bg-ink text-white hover:bg-ink-hover'
                    }`}
                  >
                    {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                    <span aria-live="polite">{copied ? tx(ui.drawer.copied, lang) : tx(ui.drawer.copyPrompt, lang)}</span>
                  </button>

                  <div>
                    <p className="mb-2 mt-5 text-[13px] font-medium text-ink-2">{tx(ui.drawer.openIn, lang)}</p>
                    <div className="grid grid-cols-3 gap-2">
                      {tools.map(tool => (
                        <button
                          key={tool.key}
                          type="button"
                          onClick={() => handleOpenIn(tool)}
                          className="flex min-h-[48px] cursor-pointer items-center justify-center gap-1 rounded-full border border-black/[0.12] bg-white px-2 text-sm font-medium text-ink transition-colors hover:bg-studio focus-visible:outline-2 focus-visible:outline-accent"
                        >
                          {tool.label}
                          <ArrowUpRight size={14} className="text-ink-2" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="!mt-6 flex flex-col items-stretch gap-3 rounded-2xl border border-black/[0.06] bg-studio p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-mono text-[13px] font-medium text-ink">SKILL.md</p>
                      <p className="text-[13px] text-ink-2">{tx(ui.drawer.skillHint, lang)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadSkill}
                      className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-[rgba(0,113,227,0.22)] bg-white px-5 text-sm font-medium text-accent-ink transition-colors hover:bg-[rgba(0,113,227,0.08)] focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <Download size={15} aria-hidden="true" />
                      {tx(ui.drawer.downloadSkill, lang)}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            key="toast"
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.25 }}
            className="toast-pos fixed left-1/2 z-[65] w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-center text-sm font-medium text-white shadow-[0_12px_32px_rgba(0,0,0,0.18)]"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

function EnrichedSection({
  item,
  vars,
  setVars,
  onReset,
  lang,
  carried,
}: {
  item: LiveItem
  vars: Record<string, string>
  setVars: (v: Record<string, string>) => void
  onReset: () => void
  lang: Lang
  carried: boolean
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">
          {tx(ui.drawer.remixEngine, lang)}
        </h3>
        <button
          type="button"
          onClick={onReset}
          className="-mr-2 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-accent-ink transition-colors hover:bg-[rgba(0,113,227,0.08)] focus-visible:outline-2 focus-visible:outline-accent"
        >
          <RotateCcw size={13} aria-hidden="true" />
          {tx(ui.drawer.reset, lang)}
        </button>
      </div>
      <p className="mt-1 text-[13px] text-ink-2">{tx(ui.drawer.customize, lang)}</p>
      {carried && (
        <p className="mt-2 inline-flex rounded-full bg-[rgba(0,113,227,0.08)] px-2.5 py-1 text-[12px] font-medium text-accent-ink">
          {tx(ui.drawer.fromStudio, lang)}
        </p>
      )}

      <div className="mt-4 space-y-4">
        {item.remixVariables.map(rv => {
          const id = `drawer-${rv.key}`
          return (
            <div key={rv.key}>
              <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-ink">
                {rv.label[lang] ?? rv.label.en ?? rv.key}
              </label>
              <input
                id={id}
                type="text"
                value={vars[rv.key] ?? ''}
                spellCheck={false}
                onChange={e =>
                  setVars({ ...vars, [rv.key]: e.target.value })
                }
                className="h-12 w-full rounded-xl border border-black/[0.12] bg-white px-4 text-base text-ink outline-none transition-[border-color,box-shadow] hover:border-black/20 focus:border-accent focus:ring-4 focus:ring-accent/25 md:text-[15px]"
              />
            </div>
          )
        })}
      </div>

      {/* Prompt preview */}
      <div className="mt-6">
        <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{tx(ui.drawer.promptPreview, lang)}</h3>
        <div className="soft-scroll mt-3 max-h-64 overflow-y-auto overscroll-contain whitespace-pre-wrap rounded-2xl border border-black/[0.06] bg-studio p-4 text-[14px] leading-[1.7] text-ink [overflow-wrap:anywhere] md:p-5">
          <PromptView
            template={item.remixPrompt[lang] ?? item.remixPrompt.en ?? ''}
            vars={vars}
          />
        </div>
      </div>
    </>
  )
}

function PendingSection({
  goal,
  setGoal,
  promptText,
  lang,
}: {
  goal: string
  setGoal: (g: string) => void
  promptText: string
  lang: Lang
}) {
  return (
    <>
      <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{tx(ui.drawer.pendingTitle, lang)}</h3>
      <p className="mt-1 text-[13px] text-ink-2">{tx(ui.drawer.pendingHint, lang)}</p>

      <div className="mt-4">
        <label htmlFor="drawer-goal" className="mb-1.5 block text-[13px] font-medium text-ink">
          {tx(ui.drawer.goalLabel, lang)}
        </label>
        <input
          id="drawer-goal"
          type="text"
          value={goal}
          spellCheck={false}
          placeholder={tx(ui.drawer.goalPlaceholder, lang)}
          onChange={e => setGoal(e.target.value)}
          className="h-12 w-full rounded-xl border border-black/[0.12] bg-white px-4 text-base text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-2 hover:border-black/20 focus:border-accent focus:ring-4 focus:ring-accent/25 md:text-[15px]"
        />
      </div>

      <div className="mt-6">
        <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{tx(ui.drawer.promptPreview, lang)}</h3>
        <div className="soft-scroll mt-3 max-h-64 overflow-y-auto overscroll-contain whitespace-pre-wrap rounded-2xl border border-black/[0.06] bg-studio p-4 text-[14px] leading-[1.7] text-ink [overflow-wrap:anywhere] md:p-5">
          {promptText}
        </div>
      </div>
    </>
  )
}

function SourceBadge({ source }: { source: string }) {
  const color = sourceColors[source as keyof typeof sourceColors] ?? '#6E6E73'
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium text-white" style={{ backgroundColor: color }}>
      <span className="h-1.5 w-1.5 rounded-full bg-white/60" aria-hidden="true" />
      {source}
    </span>
  )
}

function HeatPill({ score }: { score: number }) {
  const bg =
    score >= 80
      ? 'bg-[rgba(239,68,68,0.10)] text-[#DC2626]'
      : score >= 50
        ? 'bg-[rgba(245,158,11,0.10)] text-[#D97706]'
        : 'bg-[rgba(0,113,227,0.08)] text-accent-ink'
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums ${bg}`}>
      <Flame size={12} aria-hidden="true" />
      {score}
    </span>
  )
}
