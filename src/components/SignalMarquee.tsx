import { useReducedMotion } from 'framer-motion'
import { useLang, tx, ui } from '../i18n'
import { sourceColors, localTitle, formatMetric } from '../data'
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

  if (items.length === 0) return null

  const renderItem = (item: LiveItem, idx: number, inert?: boolean) => (
    <button
      key={`${item.id}-${idx}`}
      type="button"
      onClick={() => onSelectItem(item)}
      tabIndex={inert ? -1 : undefined}
      className="inline-flex shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap px-5 py-3 text-[13px] text-ink transition-colors hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: sourceColors[item.source] }}
        aria-hidden="true"
      />
      <span className="max-w-[280px] truncate font-medium">{localTitle(item, lang)}</span>
      <span className="font-mono text-[12px] text-ink-2">{formatMetric(item)}</span>
    </button>
  )

  return (
    <div
      role="region"
      aria-label={tx(ui.marquee.label, lang)}
      className={`border-y border-black/[0.06] ${reduce ? 'overflow-x-auto' : 'overflow-hidden'}`}
    >
      <div
        className={`flex w-max ${reduce ? '' : 'marquee-track'}`}
        onMouseEnter={e => {
          if (!reduce) (e.currentTarget as HTMLElement).style.animationPlayState = 'paused'
        }}
        onMouseLeave={e => {
          if (!reduce) (e.currentTarget as HTMLElement).style.animationPlayState = 'running'
        }}
        onFocusCapture={e => {
          if (!reduce) (e.currentTarget as HTMLElement).style.animationPlayState = 'paused'
        }}
        onBlurCapture={e => {
          if (!reduce && !e.currentTarget.contains(e.relatedTarget as Node))
            (e.currentTarget as HTMLElement).style.animationPlayState = 'running'
        }}
      >
        {items.map((item, i) => renderItem(item, i))}
        {!reduce && (
          <div aria-hidden="true" className="contents">
            {items.map((item, i) => renderItem(item, i + items.length, true))}
          </div>
        )}
      </div>
    </div>
  )
}
