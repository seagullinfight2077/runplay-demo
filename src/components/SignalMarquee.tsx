import { useState, type FocusEvent } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useLang, tx, ui } from '../i18n'
import { localTitle, formatMetric } from '../data'
import type { LiveItem } from '../data'

export function SignalMarquee({
  items,
  onSelectItem,
}: {
  items: LiveItem[]
  onSelectItem: (item: LiveItem) => void
}) {
  const { lang } = useLang()
  const reduce = useReducedMotion()
  // Keyboard focus inside the ticker freezes it into a static, scrollable strip so the
  // focused signal is always visible (a paused transform could leave it clipped).
  const [kbdFocus, setKbdFocus] = useState(false)
  const animated = !reduce && !kbdFocus

  if (items.length === 0) return null

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement
    if (!el.matches(':focus-visible')) {
      if (animated) e.currentTarget.style.animationPlayState = 'paused'
      return
    }
    if (!kbdFocus) setKbdFocus(true)
    requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
  }
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return
    setKbdFocus(false)
    e.currentTarget.style.animationPlayState = 'running'
  }

  const renderItem = (item: LiveItem, idx: number, inert?: boolean) => (
    <button
      key={`${item.id}-${idx}`}
      type="button"
      onClick={() => onSelectItem(item)}
      tabIndex={inert ? -1 : undefined}
      className="inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap px-4 py-2.5 text-[12px] text-meta transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
    >
      <span className="text-[10px] font-medium uppercase tracking-[0.06em]">{item.source}</span>
      <span className="max-w-[260px] truncate">{localTitle(item, lang)}</span>
      <span className="font-mono text-[11px] tabular-nums">{formatMetric(item)}</span>
      <span className="pl-2 text-line/[0.15]" aria-hidden="true">/</span>
    </button>
  )

  return (
    <div
      role="region"
      aria-label={tx(ui.marquee.label, lang)}
      className="bh-glass bh-marquee edge-fade mx-auto max-w-[1200px] border-y border-line/[0.05]"
    >
      {/* Night: the glass above stays unmasked (constant contrast behind the text); only this
          inner scroller fades at the edges, and only while it is animating. Day: unchanged. */}
      <div className={`bh-marquee-scroll no-scrollbar ${animated ? 'bh-marquee-fade overflow-hidden' : 'overflow-x-auto'}`}>
        <div
          className={`flex w-max ${animated ? 'marquee-track' : ''}`}
          onMouseEnter={e => {
            if (animated) e.currentTarget.style.animationPlayState = 'paused'
          }}
          onMouseLeave={e => {
            if (animated && !e.currentTarget.contains(document.activeElement)) e.currentTarget.style.animationPlayState = 'running'
          }}
          onFocusCapture={onFocus}
          onBlurCapture={onBlur}
        >
          {items.map((item, i) => renderItem(item, i))}
          {animated && (
            <div aria-hidden="true" className="contents">
              {items.map((item, i) => renderItem(item, i + items.length, true))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
