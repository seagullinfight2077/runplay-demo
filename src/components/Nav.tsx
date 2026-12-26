import { motion } from 'framer-motion'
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
  { href: '#workflows', label: ui.nav.workflows },
  { href: '#standard', label: ui.nav.standard },
]

export function Nav({ onScrollToTop, onNavigate }: { onScrollToTop: () => void; onNavigate: (hash: string) => void }) {
  const { lang, setLang } = useLang()

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-black/[0.06] bg-white/80 backdrop-blur-xl backdrop-saturate-150">
      <nav
        aria-label={tx(ui.aria.primaryNav, lang)}
        className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 px-4 md:h-16 md:px-6"
      >
        <a
          href="#"
          className="flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-label={tx(ui.aria.home, lang)}
          onClick={e => {
            e.preventDefault()
            onScrollToTop()
          }}
        >
          <Emblem size={26} />
          <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink">RunPlay</span>
        </a>

        <ul className="hidden items-center gap-1 md:flex">
          {links.map(l => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={e => {
                  e.preventDefault()
                  onNavigate(l.href)
                }}
                className="flex min-h-[44px] items-center rounded-full px-4 text-sm text-ink/80 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
              >
                {tx(l.label, lang)}
              </a>
            </li>
          ))}
        </ul>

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
                className={`relative flex h-11 min-w-[44px] cursor-pointer items-center justify-center rounded-full px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  active ? 'text-ink' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {active && (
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
      </nav>
    </header>
  )
}
