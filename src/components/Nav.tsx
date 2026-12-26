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

const links = [
  { href: '#studio', label: ui.nav.studio },
  { href: '#featured', label: ui.nav.featured },
  { href: '#signals', label: ui.nav.signals },
  { href: '#manifesto', label: ui.nav.manifesto },
]

export function Nav({
  totalItems,
  onScrollToTop,
  onNavigate,
  onSearchOpen,
}: {
  totalItems: number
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
    <header className="fixed inset-x-0 top-0 z-50 border-b border-black/[0.06] bg-white/80 backdrop-blur-xl backdrop-saturate-150">
      <nav
        aria-label={tx(ui.aria.primaryNav, lang)}
        className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 px-4 md:h-16 md:px-6"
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

        {/* Live pill */}
        <span className="hidden items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/70 px-2.5 py-1 text-[12px] font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)] backdrop-blur sm:inline-flex">
          <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#10B981]" />
          </span>
          <span className="tabular-nums">{totalItems}</span> LIVE
        </span>

        {/* Desktop nav links */}
        <ul className="hidden items-center gap-1 md:flex">
          {links.map(l => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={e => go(e, l.href)}
                className="flex min-h-[44px] items-center rounded-full px-4 text-sm text-ink/80 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
              >
                {tx(l.label, lang)}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          {/* ⌘K search trigger */}
          <button
            type="button"
            onClick={onSearchOpen}
            aria-label={tx(ui.island.open, lang)}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.08] bg-studio px-3 text-[13px] text-ink-2 transition-colors hover:bg-studio-hover focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Search size={14} aria-hidden="true" />
            <kbd className="hidden font-mono text-[11px] sm:inline">⌘K</kbd>
          </button>

          {/* Language switcher */}
          <div
            role="group"
            aria-label={tx(ui.nav.language, lang)}
            className="flex shrink-0 items-center rounded-full bg-studio p-1"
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
                  className={`relative flex h-9 min-w-[36px] cursor-pointer items-center justify-center rounded-full px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                    active ? 'text-ink' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {active && reduce && (
                    <span className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.06]" />
                  )}
                  {active && !reduce && (
                    <motion.span
                      layoutId="lang-pill"
                      className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.06]"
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
      <nav aria-label={tx(ui.nav.mobileJump, lang)} className="border-t border-black/[0.04] md:hidden">
        <ul className="mx-auto flex max-w-[1200px] items-center justify-center gap-1 px-2">
          {links.map(l => (
            <li key={l.href} className="min-w-0">
              <a
                href={l.href}
                onClick={e => go(e, l.href)}
                className="flex min-h-11 items-center truncate rounded-full px-3 text-[13px] font-medium text-ink/80 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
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
