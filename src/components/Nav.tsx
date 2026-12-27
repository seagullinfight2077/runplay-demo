import type { MouseEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Search } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import type { Lang } from '../i18n'
import { Emblem } from './Logo'

export const langs: { code: Lang; label: string; name: string }[] = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'zh-tw', label: '繁中', name: '繁體中文' },
  { code: 'es', label: 'ES', name: 'Español' },
]

/** Platform-aware shortcut hint: ⌘K on Apple devices, Ctrl K elsewhere (the handler accepts both). */
const isApple =
  typeof navigator !== 'undefined' &&
  /mac|iphone|ipad|ipod/i.test(
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
      navigator.platform ||
      navigator.userAgent,
  )
const shortcutLabel = isApple ? '⌘K' : 'Ctrl K'

const links = [
  { href: '#studio', label: ui.nav.studio },
  { href: '#featured', label: ui.nav.featured },
  { href: '#signals', label: ui.nav.signals },
  { href: '#manifesto', label: ui.nav.manifesto },
]

export function Nav({
  onScrollToTop,
  onNavigate,
  onSearchOpen,
}: {
  onScrollToTop: () => void
  onNavigate: (hash: string) => void
  onSearchOpen: () => void
}) {
  const { lang, setLang } = useLang()
  const reduce = useReducedMotion()

  const go = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault()
    onNavigate(href)
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-[rgba(15,15,17,0.06)] bg-white/[0.94] backdrop-blur-xl backdrop-saturate-150">
      <nav
        aria-label={tx(ui.aria.primaryNav, lang)}
        className="relative mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 px-4 md:h-16 md:px-6"
      >
        {/* Logo + wordmark */}
        <a
          href="#"
          className="flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-label={tx(ui.aria.home, lang)}
          onClick={e => { e.preventDefault(); onScrollToTop() }}
        >
          <Emblem className="h-7 w-7" />
          <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink">RunPlay</span>
        </a>

        {/* Desktop nav links */}
        <ul className="hidden min-w-0 items-center gap-0 md:flex lg:absolute lg:left-1/2 lg:-translate-x-1/2 lg:gap-0.5">
          {links.map(l => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={e => go(e, l.href)}
                className="flex min-h-[44px] items-center rounded-full px-2.5 text-[13.5px] whitespace-nowrap text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent lg:px-4"
              >
                {tx(l.label, lang)}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex shrink-0 items-center gap-2">
          {/* ⌘K search trigger */}
          <button
            type="button"
            data-search-trigger
            onClick={onSearchOpen}
            aria-label={tx(ui.island.open, lang)}
            aria-haspopup="dialog"
            aria-keyshortcuts={isApple ? 'Meta+K' : 'Control+K'}
            className="surface-well flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] text-meta transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent sm:px-3"
          >
            <Search size={14} aria-hidden="true" />
            <kbd className="hidden font-mono text-[11px] sm:inline">{shortcutLabel}</kbd>
          </button>

          {/* Language switcher */}
          <div
            role="group"
            aria-label={tx(ui.nav.language, lang)}
            className="surface-well flex shrink-0 items-center rounded-full p-[3px]"
          >
            {langs.map(l => {
              const active = lang === l.code
              return (
                <button
                  key={l.code}
                  type="button"
                  lang={l.code === 'zh-tw' ? 'zh-TW' : l.code}
                  aria-pressed={active}
                  aria-label={l.name}
                  onClick={() => setLang(l.code)}
                  className={`relative flex h-[30px] min-w-[36px] cursor-pointer items-center justify-center rounded-full px-2.5 text-[12.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                    active ? 'text-ink' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {active && reduce && (
                    <span className="surface-thumb absolute inset-0 rounded-full" />
                  )}
                  {active && !reduce && (
                    <motion.span
                      layoutId="lang-pill"
                      className="surface-thumb absolute inset-0 rounded-full"
                      transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
                    />
                  )}
                  <span className="relative z-10">{l.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </nav>

      {/* Mobile jump links */}
      <nav aria-label={tx(ui.nav.mobileJump, lang)} className="border-t border-[rgba(15,15,17,0.04)] md:hidden">
        <ul className="mx-auto flex max-w-[1200px] items-center justify-center gap-1 px-2">
          {links.map(l => (
            <li key={l.href} className="min-w-0">
              <a
                href={l.href}
                onClick={e => go(e, l.href)}
                className="flex min-h-11 items-center truncate rounded-full px-3 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              >
                {tx(l.label, lang)}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
