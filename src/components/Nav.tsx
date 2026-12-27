import type { MouseEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Moon, Search, Sun } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import type { Lang } from '../i18n'
import { Emblem } from './Logo'
import { useTheme } from '../theme'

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

/**
 * Page-ordered anchors. `desk` = the breakpoint from which a link shows in the
 * desktop bar, so the bar never crowds the controls: the four Wave-1 anchors
 * from md, Studio/Index from lg, everything from xl. The mobile jump bar lists
 * all of them in a horizontally scrollable strip.
 */
const links = [
  { href: '#studio', label: ui.nav.studio, desk: 'hidden lg:block' },
  { href: '#updates', label: ui.nav.updates, desk: '' },
  { href: '#articles', label: ui.nav.articles, desk: '' },
  { href: '#featured', label: ui.nav.featured, desk: 'hidden xl:block' },
  { href: '#skills', label: ui.nav.skills, desk: '' },
  { href: '#signals', label: ui.nav.signals, desk: 'hidden lg:block' },
  { href: '#mcp', label: ui.nav.mcp, desk: '' },
  { href: '#manifesto', label: ui.nav.manifesto, desk: 'hidden xl:block' },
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
  const { theme, toggleTheme } = useTheme()
  const reduce = useReducedMotion()
  const night = theme === 'dark'

  const go = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault()
    onNavigate(href)
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line/[0.06] bg-[var(--bg-elevated)] backdrop-blur-xl backdrop-saturate-150">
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
          {/* Wordmark yields on very narrow phones (<380px) so the controls never clip; the link keeps its aria-label. */}
          <span className="hidden text-[17px] font-semibold tracking-[-0.02em] text-ink min-[380px]:inline">RunPlay</span>
        </a>

        {/* Desktop nav links */}
        <ul className="hidden min-w-0 flex-1 items-center justify-center gap-0 md:flex lg:gap-1">
          {links.map(l => (
            <li key={l.href} className={l.desk}>
              <a
                href={l.href}
                onClick={e => go(e, l.href)}
                className="flex min-h-[44px] items-center rounded-full px-2 text-[13.5px] whitespace-nowrap text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent xl:px-3"
              >
                {tx(l.label, lang)}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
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

          {/* Day / Night theme switch — tactile pill with a spring-sliding thumb */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={tx(night ? ui.theme.toLight : ui.theme.toDark, lang)}
            title={tx(night ? ui.theme.toLight : ui.theme.toDark, lang)}
            data-theme-toggle
            className="surface-well group/theme relative flex h-9 shrink-0 cursor-pointer items-center rounded-full p-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.97] transition-transform"
          >
            {(['light', 'dark'] as const).map(t => {
              const on = theme === t
              const Icon = t === 'light' ? Sun : Moon
              return (
                <span key={t} className="relative flex h-[30px] w-[28px] items-center justify-center sm:w-[32px]">
                  {on && (
                    <motion.span
                      layoutId={reduce ? undefined : 'theme-pill'}
                      className="surface-thumb absolute inset-0 rounded-full dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_0_0_1px_rgba(255,255,255,0.10),0_0_14px_-2px_rgba(59,130,246,0.55)]"
                      transition={{ type: 'spring', bounce: 0.25, duration: 0.5 }}
                    />
                  )}
                  <Icon
                    size={15}
                    strokeWidth={on ? 2.1 : 1.7}
                    aria-hidden="true"
                    className={`relative z-10 transition-colors duration-300 ${
                      on ? (t === 'light' ? 'text-[#B45309]' : 'text-ink') : 'text-meta group-hover/theme:text-ink'
                    }`}
                  />
                </span>
              )
            })}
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
                  className={`relative flex h-[30px] min-w-[34px] cursor-pointer items-center justify-center rounded-full px-2 text-[12.5px] sm:min-w-[36px] sm:px-2.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                    active ? 'text-ink' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={reduce ? undefined : 'lang-pill'}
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
      <nav aria-label={tx(ui.nav.mobileJump, lang)} className="border-t border-line/[0.06] md:hidden dark:border-line/[0.09]">
        <ul className="no-scrollbar mx-auto flex max-w-[1200px] items-center gap-1 overflow-x-auto px-2 [mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)]">
          {links.map(l => (
            <li key={l.href} className="shrink-0">
              <a
                href={l.href}
                onClick={e => go(e, l.href)}
                className="flex min-h-11 items-center rounded-full px-3 text-[13px] font-medium whitespace-nowrap text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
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
