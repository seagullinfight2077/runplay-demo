import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Copy, Check, Download, ExternalLink } from 'lucide-react'
import { useLang, tx, ui, resolveDefault } from '../i18n'
import type { Exhibit } from '../data'
import { categoryMap } from '../data'

function interpolatePrompt(template: string, vars: Record<string, string>) {
  const parts = template.split(/(\{\{[^}]+\}\})/)
  return parts.map((part, i) => {
    const m = part.match(/^\{\{(.+)\}\}$/)
    if (m) {
      const val = vars[m[1]] ?? part
      return (
        <span
          key={i}
          className="rounded px-0.5"
          style={{ background: 'rgba(255,77,28,0.16)', color: '#FF7A52' }}
        >
          {val}
        </span>
      )
    }
    return <span key={i}>{part}</span>
  })
}

function getPromptText(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{([^}]+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`)
}

const tools = [
  { key: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/', param: 'q' },
  { key: 'claude', label: 'Claude', url: 'https://claude.ai/new', param: 'q' },
  { key: 'grok', label: 'Grok', url: 'https://x.com/i/grok', param: 'text' },
] as const

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

export function Drawer({
  exhibit,
  onClose,
  initialValues,
}: {
  exhibit: Exhibit | null
  onClose: () => void
  initialValues?: Record<string, string>
}) {
  const { lang } = useLang()
  const [values, setValues] = useState<Record<string, string>>({})
  const [copied, setCopied] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const copiedTimerRef = useRef<number | undefined>(undefined)
  const toastTimerRef = useRef<number | undefined>(undefined)
  const lastExhibitRef = useRef<Exhibit | null>(null)

  if (exhibit) lastExhibitRef.current = exhibit
  const displayExhibit = exhibit ?? lastExhibitRef.current

  const resetValues = useCallback(() => {
    if (!exhibit) return
    const defaults: Record<string, string> = {}
    exhibit.inputs.forEach(inp => {
      const initVal = initialValues?.[inp.key]
      defaults[inp.key] = initVal ?? resolveDefault(inp.defaultValue, lang)
    })
    setValues(defaults)
  }, [exhibit, initialValues, lang])

  useEffect(() => {
    resetValues()
    setCopied(false)
    setToast(null)
    clearTimeout(copiedTimerRef.current)
    clearTimeout(toastTimerRef.current)
  }, [exhibit, resetValues])

  useEffect(() => {
    return () => {
      clearTimeout(copiedTimerRef.current)
      clearTimeout(toastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!exhibit) return

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault()
            last.focus()
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault()
            first.focus()
          }
        }
      }
    }
    window.addEventListener('keydown', onKey)

    requestAnimationFrame(() => {
      const firstFocusable = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)
      firstFocusable?.focus()
    })

    return () => window.removeEventListener('keydown', onKey)
  }, [exhibit, onClose])

  const fullVars = displayExhibit
    ? {
        ...Object.fromEntries(
          displayExhibit.inputs.map(i => [i.key, resolveDefault(i.defaultValue, lang)]),
        ),
        ...values,
      }
    : {}
  const promptText = displayExhibit
    ? getPromptText(tx(displayExhibit.prompt, lang), fullVars)
    : ''

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(promptText)
      setCopied(true)
      clearTimeout(copiedTimerRef.current)
      copiedTimerRef.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  const handleOpenIn = (tool: (typeof tools)[number]) => {
    if (!displayExhibit) return
    const encoded = encodeURIComponent(promptText)
    const fullUrl = `${tool.url}?${tool.param}=${encoded}`

    if (fullUrl.length <= 2048) {
      window.open(fullUrl, '_blank', 'noopener')
    } else {
      window.open(tool.url, '_blank', 'noopener')
      navigator.clipboard.writeText(promptText).then(
        () => {
          setToast(`${tx(ui.drawer.toastPrefix, lang)} ${tool.label}`)
          clearTimeout(toastTimerRef.current)
          toastTimerRef.current = window.setTimeout(() => setToast(null), 3500)
        },
        () => {
          setToast(tx(ui.drawer.toastClipboardError, lang))
          clearTimeout(toastTimerRef.current)
          toastTimerRef.current = window.setTimeout(() => setToast(null), 3500)
        },
      )
    }
  }

  const handleDownloadSkill = () => {
    if (!displayExhibit) return
    const title = tx(displayExhibit.title, lang)
    const slug = tx(displayExhibit.title, 'en').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const description = tx(displayExhibit.aeoSummary, lang).split('.')[0] + '.'
    const params = displayExhibit.inputs
      .map(i => `- **${tx(i.label, 'en')}**: ${fullVars[i.key] ?? resolveDefault(i.defaultValue, lang)}`)
      .join('\n')
    const content = `---
name: ${slug}
description: "${description}"
metadata:
  id: ${displayExhibit.id}
  tool_stack: "${displayExhibit.tools}"
  verified_date: "${displayExhibit.verified}"
  difficulty: "${tx(displayExhibit.difficulty, 'en')}"
  language: "${lang}"
---

# ${title}

## AEO Canonical Summary

${tx(displayExhibit.aeoSummary, lang)}

## Parameters

${params}

## Prompt

${promptText}
`
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'SKILL.md'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleResetValues = () => {
    if (!displayExhibit) return
    const defaults: Record<string, string> = {}
    displayExhibit.inputs.forEach(inp => {
      defaults[inp.key] = resolveDefault(inp.defaultValue, lang)
    })
    setValues(defaults)
  }

  return (
    <AnimatePresence>
      {exhibit && displayExhibit && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[60]"
            style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            key="panel"
            ref={panelRef}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed right-0 top-0 bottom-0 z-[61] w-full max-w-[600px] overflow-y-auto overscroll-contain bg-elevated"
            style={{ borderLeft: '1px solid rgba(255,255,255,0.08)' }}
            role="dialog"
            aria-modal="true"
            aria-label={tx(displayExhibit.title, lang)}
            data-lenis-prevent
          >
            {/* Close */}
            <button
              onClick={onClose}
              className="sticky top-0 float-right z-10 m-3 flex h-11 w-11 items-center justify-center rounded-full transition-colors cursor-pointer hover:bg-white/10 bg-elevated/80 backdrop-blur-sm"
              aria-label={tx(ui.aria.close, lang)}
            >
              <X size={18} className="text-muted" />
            </button>

            {/* Cover */}
            <div className="relative aspect-[21/9] w-full overflow-hidden -mt-11">
              <img
                src={displayExhibit.cover}
                alt={tx(displayExhibit.title, lang)}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-elevated to-transparent" />
              <div className="absolute bottom-4 left-5 right-5">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-muted">
                    {String(displayExhibit.id).padStart(2, '0')}
                  </span>
                  <span className="text-xs text-vermilion-aa">
                    {tx(categoryMap[displayExhibit.category], lang)}
                  </span>
                </div>
                <h2 className="font-serif text-2xl md:text-3xl text-bone leading-tight">
                  {tx(displayExhibit.title, lang)}
                </h2>
              </div>
            </div>

            <div className="px-5 pb-8 pt-4 space-y-6">
              {/* AEO Summary */}
              <div
                className="rounded-lg p-4"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
              >
                <span className="font-mono text-[10px] tracking-widest text-vermilion-aa block mb-2">
                  {tx(ui.drawer.aeoLabel, lang)}
                </span>
                <p className="text-sm text-bone/90 leading-relaxed">
                  {tx(displayExhibit.aeoSummary, lang)}
                </p>
              </div>

              {/* 4-cell metadata */}
              <div
                className="grid grid-cols-2 md:grid-cols-4 rounded-lg overflow-hidden"
                style={{ border: '1px solid rgba(255,255,255,0.08)' }}
              >
                {[
                  { label: ui.drawer.toolStack, value: displayExhibit.tools },
                  { label: ui.drawer.runtime, value: displayExhibit.runtime },
                  { label: ui.drawer.verified, value: displayExhibit.verified },
                  { label: ui.drawer.difficulty, value: tx(displayExhibit.difficulty, lang) },
                ].map((cell, i) => (
                  <div
                    key={i}
                    className="px-3 py-2.5"
                    style={{
                      background: 'rgba(255,255,255,0.02)',
                      borderBottom: i < 2 ? '1px solid rgba(255,255,255,0.06)' : undefined,
                      borderRight: i % 2 === 0 ? '1px solid rgba(255,255,255,0.06)' : undefined,
                    }}
                  >
                    <span className="block font-mono text-[10px] text-muted tracking-wide mb-0.5">
                      {tx(cell.label, lang)}
                    </span>
                    <span className="block text-xs text-bone">{cell.value}</span>
                  </div>
                ))}
              </div>

              {/* Inputs */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-xs text-muted tracking-wide">
                    {tx(ui.drawer.parameters, lang)}
                  </span>
                  <button
                    onClick={handleResetValues}
                    className="text-[11px] text-muted hover:text-bone transition-colors cursor-pointer min-h-[44px] px-2 flex items-center"
                  >
                    {tx(ui.drawer.reset, lang)}
                  </button>
                </div>
                <div className="space-y-2.5">
                  {displayExhibit.inputs.map(inp => {
                    const inputId = `drawer-input-${inp.key}`
                    return (
                      <div key={inp.key}>
                        <label htmlFor={inputId} className="block text-xs text-muted mb-1 font-mono">
                          {tx(inp.label, lang)}
                        </label>
                        <input
                          id={inputId}
                          type="text"
                          value={values[inp.key] ?? resolveDefault(inp.defaultValue, lang)}
                          onChange={e => setValues(v => ({ ...v, [inp.key]: e.target.value }))}
                          className="w-full bg-obsidian rounded px-3 py-2 text-base sm:text-sm text-bone font-mono outline-none ring-1 ring-white/[0.08] transition-shadow focus:ring-vermilion/50"
                        />
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Prompt output */}
              <div>
                <span className="block font-mono text-xs text-muted tracking-wide mb-2">
                  {tx(ui.drawer.generatedPrompt, lang)}
                </span>
                <div
                  className="rounded-lg p-4 font-mono text-xs md:text-sm leading-relaxed max-h-48 overflow-y-auto overscroll-contain [overflow-wrap:anywhere] whitespace-pre-wrap"
                  style={{ background: 'rgba(9,9,11,0.6)', border: '1px solid rgba(255,255,255,0.05)' }}
                  data-lenis-prevent
                >
                  {interpolatePrompt(tx(displayExhibit.prompt, lang), fullVars)}
                </div>
              </div>

              {/* Action dock */}
              <div className="space-y-3">
                {/* Copy */}
                <button
                  onClick={handleCopy}
                  className="flex w-full items-center justify-center gap-2 rounded-lg py-2.5 min-h-[44px] text-sm font-mono transition-colors cursor-pointer"
                  style={{
                    background: copied ? 'rgba(255,77,28,0.15)' : 'rgba(255,255,255,0.06)',
                    color: copied ? '#FF7A52' : '#F4F3EE',
                    border: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? tx(ui.drawer.copied, lang) : tx(ui.drawer.copyPrompt, lang)}
                </button>

                {/* Open in tools */}
                <div className="grid grid-cols-3 gap-2">
                  {tools.map(tool => (
                    <button
                      key={tool.key}
                      onClick={() => handleOpenIn(tool)}
                      className="flex items-center justify-center gap-1.5 rounded-lg py-2 min-h-[44px] text-xs font-mono text-muted hover:text-bone transition-colors cursor-pointer"
                      style={{ border: '1px solid rgba(255,255,255,0.08)' }}
                    >
                      <ExternalLink size={12} />
                      {tool.label}
                    </button>
                  ))}
                </div>

                {/* Download SKILL.md */}
                <button
                  onClick={handleDownloadSkill}
                  className="flex w-full items-center justify-center gap-2 rounded-lg py-2.5 min-h-[44px] text-sm font-mono text-vermilion transition-colors cursor-pointer hover:bg-vermilion/10"
                  style={{ border: '1px solid rgba(255,77,28,0.3)' }}
                >
                  <Download size={14} />
                  {tx(ui.drawer.downloadSkill, lang)}
                </button>
              </div>
            </div>
          </motion.div>

          {/* Toast */}
          <AnimatePresence>
            {toast && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-lg px-4 py-2.5 text-sm text-bone"
                style={{
                  background: '#16161A',
                  border: '1px solid rgba(255,255,255,0.1)',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
                }}
              >
                {toast}
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </AnimatePresence>
  )
}
