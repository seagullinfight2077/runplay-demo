import { Component, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react'
import { ArrowUpRight, Check, Copy } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import type { T } from '../i18n'
import { copyText } from '../clipboard'
import { safeUrl } from '../wave1'

/* ── Section header (matches Featured / Signals typographic rhythm) ── */

export function SectionHead({
  eyebrow,
  title,
  titleId,
  children,
}: {
  eyebrow: string
  title: string
  titleId: string
  children?: ReactNode
}) {
  return (
    <div className="max-w-2xl">
      <p className="meta-label">{eyebrow}</p>
      <h2 id={titleId} className="display-2 mt-3 text-balance text-ink">
        {title}
      </h2>
      {children}
    </div>
  )
}

/* ── Inline loading / unavailable state (scoped to one section) ── */

export function Wave1Status({ loading }: { loading: boolean }) {
  const { lang } = useLang()
  return (
    <div
      role="status"
      className="surface-well mt-8 flex min-h-16 items-center gap-3 rounded-2xl px-6 py-4 text-[14px] text-ink-2"
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full ${loading ? 'animate-pulse bg-quiet' : 'bg-[#B45309] dark:bg-[#F59E0B]'}`}
      />
      {tx(loading ? ui.wave1.loading : ui.wave1.unavailable, lang)}
    </div>
  )
}

/* ── Error isolation: a bad Wave-1 row can only blank its own section ── */

/**
 * Wraps one Wave-1 surface. If it throws while rendering, only that surface is
 * replaced by the inline "unavailable" note; the playbooks and the rest of the
 * page keep working. `anchorId` keeps nav / #hash targets alive in fallback.
 */
export class Wave1Boundary extends Component<
  { children: ReactNode; anchorId?: string; bare?: boolean; resetKey?: unknown; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('[wave1] section failed to render', error, info.componentStack)
    this.props.onError?.()
  }

  componentDidUpdate(prev: { resetKey?: unknown }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false })
  }

  render() {
    if (!this.state.failed) return this.props.children
    if (this.props.bare) return null
    if (!this.props.anchorId) return <Wave1Status loading={false} />
    return (
      <section id={this.props.anchorId} className="px-4 py-12 md:px-6 md:py-16">
        <div className="mx-auto max-w-[1200px]">
          <Wave1Status loading={false} />
        </div>
      </section>
    )
  }
}

/* ── 1-click copy with inline confirmation ── */

export function CopyButton({
  text,
  label,
  className = '',
  variant = 'quiet',
}: {
  text: string
  label: T
  className?: string
  variant?: 'quiet' | 'solid'
}) {
  const { lang } = useLang()
  const [state, setState] = useState<'idle' | 'ok' | 'err'>('idle')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const onClick = () => {
    copyText(text).then(
      () => setState('ok'),
      () => setState('err'),
    )
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState('idle'), 2000)
  }

  const shown = state === 'ok' ? ui.wave1.copied : state === 'err' ? ui.wave1.copyFailed : label
  const base =
    variant === 'solid'
      ? 'btn-hardware min-h-10 px-4 text-[13px]'
      : 'surface-well min-h-10 px-4 text-[13px] text-ink-2 hover:text-ink'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!text}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${base} ${className}`}
    >
      {state === 'ok' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      <span aria-live="polite">{tx(shown, lang)}</span>
    </button>
  )
}

/* ── External link: http(s) only, new tab, noopener noreferrer ── */

export function ExternalLink({
  href,
  children,
  className = '',
  icon = true,
  label,
}: {
  href: string | null | undefined
  children: ReactNode
  className?: string
  icon?: boolean
  label?: string
}) {
  const { lang } = useLang()
  const url = safeUrl(href)
  if (!url) return <span className={className}>{children}</span>
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label ? `${label} ${tx(ui.wave1.opensNewTab, lang)}` : undefined}
      className={`inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
    >
      {children}
      {icon && <ArrowUpRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />}
    </a>
  )
}

/* ── Plain text with [label](https://…) links → safe anchors (never HTML) ── */

const MD_LINK = /\[([^\]\n]{1,300})\]\((https?:\/\/[^\s)]{1,2048})\)/g

export function RichText({ text }: { text: string }) {
  const out: ReactNode[] = []
  let last = 0
  let k = 0
  for (const m of text.matchAll(MD_LINK)) {
    const idx = m.index ?? 0
    if (idx > last) out.push(text.slice(last, idx))
    const url = safeUrl(m[2])
    out.push(
      url ? (
        <a
          key={k++}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-ink underline decoration-line/25 underline-offset-4 transition-colors hover:decoration-line/60 focus-visible:outline-2 focus-visible:outline-accent"
        >
          {m[1]}
        </a>
      ) : (
        m[1]
      ),
    )
    last = idx + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return <>{out}</>
}

/** Render a body that may contain blank-line separated paragraphs. */
export function Paragraphs({ text, className = '' }: { text: string; className?: string }) {
  const paras = text.split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
  return (
    <>
      {paras.map((p, i) => (
        <p key={i} className={`${className} whitespace-pre-line`}>
          <RichText text={p} />
        </p>
      ))}
    </>
  )
}
