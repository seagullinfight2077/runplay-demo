import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Copy, Check, ArrowRight } from 'lucide-react'
import { useLang, tx, ui, resolveDefault } from '../i18n'
import { exhibits } from '../data'
import type { Lang } from '../i18n'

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

const workflows = exhibits.slice(0, 3)

const pipelineNodes = [ui.pipeline.trigger, ui.pipeline.parse, ui.pipeline.verify, ui.pipeline.output]

export function Hero({ onOpenRemix }: { onOpenRemix: (id: number, values: Record<string, string>) => void }) {
  const { lang } = useLang()
  const [active, setActive] = useState(0)
  const [values, setValues] = useState<Record<string, string>>({})
  const [copied, setCopied] = useState(false)
  const [pulseKey, setPulseKey] = useState(0)
  const copiedTimerRef = useRef<number | undefined>(undefined)

  const wf = workflows[active]

  const resetValues = useCallback(() => {
    const defaults: Record<string, string> = {}
    wf.inputs.slice(0, 2).forEach(inp => {
      defaults[inp.key] = resolveDefault(inp.defaultValue, lang)
    })
    setValues(defaults)
  }, [wf, lang])

  useEffect(() => {
    resetValues()
    setPulseKey(k => k + 1)
    setCopied(false)
    clearTimeout(copiedTimerRef.current)
  }, [active, resetValues])

  useEffect(() => {
    return () => clearTimeout(copiedTimerRef.current)
  }, [])

  const fullVars = {
    ...Object.fromEntries(wf.inputs.map(i => [i.key, resolveDefault(i.defaultValue, lang)])),
    ...values,
  }

  const handleCopy = async () => {
    const text = getPromptText(tx(wf.prompt, lang), fullVars)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      copiedTimerRef.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  const handleValueChange = (key: string, value: string) => {
    setValues(v => ({ ...v, [key]: value }))
    setPulseKey(k => k + 1)
  }

  return (
    <section
      id="stage"
      className="relative min-h-screen flex flex-col items-center justify-center px-4 pt-24 pb-16"
    >
      {/* Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse at center, transparent 40%, #09090B 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-4xl mx-auto text-center">
        {/* Eyebrow */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex items-center justify-center gap-2 mb-6"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-vermilion opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-vermilion" />
          </span>
          <span className="font-mono text-xs tracking-widest text-muted">
            {tx(ui.hero.eyebrow, lang)}
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="font-serif text-4xl sm:text-5xl md:text-6xl lg:text-7xl text-bone leading-[1.02] tracking-[-0.02em] mb-5 text-balance"
        >
          {tx(ui.hero.headline, lang)}
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="text-muted text-base md:text-lg max-w-2xl mx-auto mb-12"
        >
          {tx(ui.hero.subtitle, lang)}
        </motion.p>

        {/* Console */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.35 }}
          className="rounded-xl overflow-hidden text-left"
          style={{ background: '#111114', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          {/* Workflow tabs */}
          <div className="flex overflow-x-auto border-b border-white/[0.08] scrollbar-none">
            {workflows.map((w, idx) => (
              <button
                key={w.id}
                onClick={() => setActive(idx)}
                className="relative shrink-0 px-3 md:px-5 py-3 min-h-[44px] text-xs md:text-sm font-mono transition-colors cursor-pointer whitespace-nowrap"
                style={{ color: active === idx ? '#F4F3EE' : '#9A9890' }}
              >
                {active === idx && (
                  <motion.div
                    layoutId="console-tab"
                    className="absolute inset-0"
                    style={{ background: 'rgba(255,255,255,0.04)' }}
                    transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
                  />
                )}
                <span className="relative z-10">
                  {tx(w.tabTitle ?? w.title, lang)}
                </span>
              </button>
            ))}
          </div>

          {/* Pipeline SVG */}
          <div className="px-4 md:px-6 pt-5 pb-2 flex justify-center">
            <Pipeline lang={lang} pulseKey={pulseKey} />
          </div>

          {/* Body */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 md:p-6 pt-2 md:pt-3">
            {/* Left: inputs */}
            <div className="space-y-3">
              {wf.inputs.slice(0, 2).map(inp => {
                const inputId = `hero-input-${inp.key}`
                return (
                  <div key={inp.key}>
                    <label htmlFor={inputId} className="block text-xs text-muted mb-1 font-mono">
                      {tx(inp.label, lang)}
                    </label>
                    <input
                      id={inputId}
                      type="text"
                      value={values[inp.key] ?? resolveDefault(inp.defaultValue, lang)}
                      onChange={e => handleValueChange(inp.key, e.target.value)}
                      className="w-full bg-obsidian rounded px-3 py-2 text-base sm:text-sm text-bone font-mono outline-none ring-1 ring-white/[0.08] transition-shadow focus:ring-vermilion/50"
                    />
                  </div>
                )
              })}
            </div>

            {/* Right: prompt output */}
            <div className="flex flex-col">
              <div
                className="flex-1 rounded p-3 font-mono text-xs md:text-sm leading-relaxed overflow-y-auto max-h-40 [overflow-wrap:anywhere] whitespace-pre-wrap console-scrollbar"
                style={{ background: 'rgba(9,9,11,0.6)', border: '1px solid rgba(255,255,255,0.05)' }}
                data-lenis-prevent
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={active}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    {interpolatePrompt(tx(wf.prompt, lang), fullVars)}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded text-xs font-mono transition-colors cursor-pointer"
                  style={{
                    background: copied ? 'rgba(255,77,28,0.15)' : 'rgba(255,255,255,0.06)',
                    color: copied ? '#FF7A52' : '#F4F3EE',
                    border: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  {copied ? tx(ui.console.copied, lang) : tx(ui.console.copy, lang)}
                </button>
                <button
                  onClick={() => onOpenRemix(wf.id, values)}
                  className="flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded text-xs font-mono text-vermilion transition-colors cursor-pointer hover:bg-vermilion/10"
                  style={{ border: '1px solid rgba(255,77,28,0.3)' }}
                >
                  {tx(ui.console.openRemix, lang)}
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function Pipeline({ lang, pulseKey }: { lang: Lang; pulseKey: number }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(true)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.1 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const w = 440
  const spacing = w / 3
  const y = 14
  const r = 7

  return (
    <div ref={containerRef} className="w-full max-w-[460px]">
      <svg
        viewBox={`0 0 ${w} 28`}
        className="w-full h-8"
        style={{ overflow: 'visible' }}
        aria-hidden="true"
      >
        {/* Lines */}
        {[0, 1, 2].map(i => (
          <line
            key={i}
            x1={i * spacing + r + 2}
            y1={y}
            x2={(i + 1) * spacing - r - 2}
            y2={y}
            stroke="rgba(255,255,255,0.12)"
            strokeWidth={1}
          />
        ))}

        {/* Animated pulse */}
        {isVisible && (
          <motion.circle
            key={pulseKey}
            cy={y}
            r={3.5}
            fill="#FF4D1C"
            style={{ filter: 'drop-shadow(0 0 6px #FF4D1C)' }}
            initial={{ cx: 0, opacity: 0 }}
            animate={{ cx: 3 * spacing, opacity: [0, 1, 1, 1, 0] }}
            transition={{ duration: 2.5, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut' }}
          />
        )}

        {/* Nodes */}
        {pipelineNodes.map((_, i) => (
          <g key={i}>
            <circle
              cx={i * spacing}
              cy={y}
              r={r}
              fill="#16161A"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth={1}
            />
            <circle cx={i * spacing} cy={y} r={2.5} fill="#FF4D1C" opacity={0.7} />
          </g>
        ))}
      </svg>
      {/* HTML labels beneath the SVG for crisp CJK/Latin rendering */}
      <div className="flex justify-between w-full mt-1">
        {pipelineNodes.map((node, i) => (
          <span
            key={i}
            className="font-mono text-[11px] sm:text-xs text-muted text-center"
            style={{ width: `${100 / pipelineNodes.length}%` }}
          >
            {tx(node, lang)}
          </span>
        ))}
      </div>
    </div>
  )
}
