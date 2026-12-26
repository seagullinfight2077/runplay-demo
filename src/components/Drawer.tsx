import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Copy, Check, Download, ArrowUpRight, RotateCcw, Sparkles } from 'lucide-react'
import { useLang, tx, ui, resolveDefault } from '../i18n'
import type { Exhibit, WorkflowEdits } from '../data'
import { copyText } from '../clipboard'
import { categoryMap, fillPrompt } from '../data'
import { PromptView } from './PromptView'
import { validateInputs, errorMessage, errorToast } from '../validation'

const MAX_URL = 2048

const tools = [
  { key: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/', param: 'q' },
  { key: 'claude', label: 'Claude', url: 'https://claude.ai/new', param: 'q' },
  { key: 'grok', label: 'Grok', url: 'https://grok.com/', param: 'q' },
] as const

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

function yamlStr(s: string) {
  // JSON strings are valid YAML double-quoted scalars
  return JSON.stringify(s.replace(/\s+/g, ' ').trim())
}

export function Drawer({
  exhibit,
  onClose,
  onExitComplete,
  edits: allEdits,
  onEdit,
  onResetEdits,
  fromStudio,
}: {
  exhibit: Exhibit | null
  onClose: () => void
  onExitComplete: () => void
  edits: WorkflowEdits
  onEdit: (id: number, key: string, value: string) => void
  onResetEdits: (id: number) => void
  fromStudio: boolean
}) {
  const { lang } = useLang()
  const [copied, setCopied] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [showMissing, setShowMissing] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const copiedTimer = useRef<number | undefined>(undefined)
  const toastTimer = useRef<number | undefined>(undefined)
  const lastExhibit = useRef<Exhibit | null>(null)

  if (exhibit) lastExhibit.current = exhibit
  const ex = exhibit ?? lastExhibit.current

  const edits = (ex && allEdits[ex.id]) || {}

  // Reset transient UI whenever a new exhibit opens (edits live in App)
  useEffect(() => {
    if (!exhibit) return
    setCopied(false)
    setToast(null)
    setShowMissing(false)
    clearTimeout(copiedTimer.current)
    clearTimeout(toastTimer.current)
  }, [exhibit])

  useEffect(
    () => () => {
      clearTimeout(copiedTimer.current)
      clearTimeout(toastTimer.current)
    },
    [],
  )

  // Escape + focus trap + initial focus
  useEffect(() => {
    if (!exhibit) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (e.isComposing || e.keyCode === 229) return // IME candidate cancel, not a close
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
  }, [exhibit, onClose])

  const flash = (msg: string) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3800)
  }

  const vars: Record<string, string> = ex
    ? Object.fromEntries(ex.inputs.map(i => [i.key, edits[i.key] ?? resolveDefault(i.defaultValue, lang)]))
    : {}
  const errors = ex ? validateInputs(ex.inputs, vars) : {}
  const invalidKeys = Object.keys(errors)
  const promptText = ex ? fillPrompt(tx(ex.prompt, lang), vars) : ''

  const guardMissing = () => {
    if (invalidKeys.length === 0) return false
    setShowMissing(true)
    flash(errorToast(errors, lang))
    const field = panelRef.current?.querySelector<HTMLInputElement>(`#drawer-${invalidKeys[0]}`)
    field?.focus({ preventScroll: true })
    field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    return true
  }

  const handleCopy = async () => {
    if (guardMissing()) return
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
    if (guardMissing()) return
    const fullUrl = `${tool.url}?${tool.param}=${encodeURIComponent(promptText)}`
    if (fullUrl.length <= MAX_URL) {
      window.open(fullUrl, '_blank', 'noopener,noreferrer')
      return
    }
    // Too long for a URL: start the clipboard copy FIRST (while this document still
    // has focus + user activation), then open the tool clean.
    const copying = copyText(promptText)
    window.open(tool.url, '_blank', 'noopener,noreferrer')
    copying.then(
      () => flash(`${tx(ui.drawer.toastLong, lang)} ${tool.label}.`),
      () => flash(tx(ui.drawer.toastClipboardError, lang)),
    )
  }

  const handleDownloadSkill = () => {
    if (!ex || guardMissing()) return
    const slug = tx(ex.title, 'en')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64)
    const params = ex.inputs.map(i => `- **${tx(i.label, lang)}** (\`${i.key}\`): ${vars[i.key]}`).join('\n')
    const steps = ex.steps.map((s, i) => `${i + 1}. ${tx(s, lang)}`).join('\n')
    const content = `---
name: ${slug}
description: ${yamlStr(tx(ex.summary, lang))}
metadata:
  source: "RunPlay"
  id: "${ex.id}"
  category: ${yamlStr(tx(categoryMap[ex.category], 'en'))}
  tools: ${yamlStr(ex.tools)}
  verified: "${ex.verified}"
  difficulty: ${yamlStr(tx(ex.difficulty, 'en'))}
  language: "${lang}"
---

# ${tx(ex.title, lang)}

${tx(ex.overview, lang)}

## Workflow

${steps}

## Parameters

${params}

## Prompt

${promptText}
`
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
    if (ex) onResetEdits(ex.id)
    setShowMissing(false)
  }

  const hasStudioEdits = fromStudio && Object.keys(edits).length > 0

  return (
    <>
      <AnimatePresence onExitComplete={onExitComplete}>
        {exhibit && ex && (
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
              data-lenis-prevent
            >
              {/* Sticky top bar */}
              <div className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-black/[0.06] bg-white/85 px-4 backdrop-blur-xl md:px-6">
                <span className="truncate text-[13px] font-medium text-ink-2">
                  {tx(categoryMap[ex.category], lang)} · {tx(ex.runtime, lang)}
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
                {/* Cover */}
                <div className="overflow-hidden rounded-[20px] border border-black/[0.05] bg-studio">
                  <img src={ex.cover} alt="" width={1280} height={800} className="aspect-[16/9] w-full object-cover" />
                </div>

                {/* Title */}
                <div className="mt-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-studio px-2.5 py-1 text-[12px] font-medium text-ink">
                      {tx(categoryMap[ex.category], lang)}
                    </span>
                    <span className="rounded-full bg-[rgba(0,113,227,0.08)] px-2.5 py-1 text-[12px] font-medium text-accent-ink">
                      {tx(ex.timeSaved, lang)}
                    </span>
                  </div>
                  <h2 id="drawer-title" className="mt-3 text-balance text-[26px] font-semibold leading-tight tracking-[-0.025em] text-ink md:text-[30px]">
                    {tx(ex.title, lang)}
                  </h2>
                  <p className="mt-3 text-pretty text-[16px] leading-relaxed text-ink-2">{tx(ex.overview, lang)}</p>
                </div>

                {/* Meta grid */}
                <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-black/[0.06] bg-black/[0.06] sm:grid-cols-4">
                  {[
                    { label: ui.drawer.toolStack, value: ex.tools },
                    { label: ui.drawer.runtime, value: tx(ex.runtime, lang) },
                    { label: ui.drawer.verified, value: ex.verified },
                    { label: ui.drawer.difficulty, value: tx(ex.difficulty, lang) },
                  ].map((c, i) => (
                    <div key={i} className="min-w-0 bg-studio px-4 py-3">
                      <dt className="text-[12px] text-ink-2">{tx(c.label, lang)}</dt>
                      <dd className="mt-0.5 text-[13px] font-medium leading-snug text-ink [overflow-wrap:anywhere]">{c.value}</dd>
                    </div>
                  ))}
                </dl>

                {/* Parameters */}
                <div className="mt-8">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{tx(ui.drawer.parameters, lang)}</h3>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="-mr-2 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-accent-ink transition-colors hover:bg-[rgba(0,113,227,0.08)] focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      {tx(ui.drawer.reset, lang)}
                    </button>
                  </div>
                  {hasStudioEdits && (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-accent-ink">
                      <Sparkles size={13} aria-hidden="true" />
                      {tx(ui.drawer.fromStudio, lang)}
                    </p>
                  )}
                  <div className="mt-4 space-y-4">
                    {ex.inputs.map(inp => {
                      const id = `drawer-${inp.key}`
                      const err = showMissing ? errors[inp.key] : undefined
                      const invalid = !!err
                      return (
                        <div key={id}>
                          <label htmlFor={id} className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 text-[13px] font-medium text-ink">
                            {tx(inp.label, lang)}
                            {err && (
                              <span id={`${id}-err`} className="text-[12px] font-medium text-[#B3261E]">
                                {errorMessage(err, lang)}
                              </span>
                            )}
                          </label>
                          <input
                            id={id}
                            type="text"
                            value={vars[inp.key]}
                            aria-invalid={invalid || undefined}
                            aria-describedby={err ? `${id}-err` : undefined}
                            spellCheck={false}
                            onChange={e => onEdit(ex.id, inp.key, e.target.value)}
                            className={`h-12 w-full rounded-xl border bg-white px-4 text-base text-ink outline-none transition-[border-color,box-shadow] focus:ring-4 md:text-[15px] ${
                              invalid
                                ? 'border-[#B3261E] focus:ring-[#B3261E]/15'
                                : 'border-black/[0.12] hover:border-black/20 focus:border-accent focus:ring-accent/25'
                            }`}
                          />
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Prompt preview */}
                <div className="mt-8">
                  <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{tx(ui.drawer.generatedPrompt, lang)}</h3>
                  <div
                    className="soft-scroll mt-3 max-h-64 overflow-y-auto overscroll-contain whitespace-pre-wrap rounded-2xl border border-black/[0.06] bg-studio p-4 text-[14px] leading-[1.7] text-ink [overflow-wrap:anywhere] md:p-5"
                    data-lenis-prevent
                  >
                    <PromptView template={tx(ex.prompt, lang)} vars={vars} />
                  </div>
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
