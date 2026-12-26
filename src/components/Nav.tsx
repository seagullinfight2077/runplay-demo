import { motion } from 'framer-motion'
import { useLang, tx, ui } from '../i18n'
import type { Lang } from '../i18n'

const langs: { code: Lang; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'zh-tw', label: '繁中' },
  { code: 'es', label: 'ES' },
]

export function Nav({ onScrollToTop }: { onScrollToTop: () => void }) {
  const { lang, setLang } = useLang()

  return (
    <header className="fixed top-4 left-1/2 z-50 -translate-x-1/2">
      <nav
        className="flex items-center gap-2 md:gap-4 rounded-full px-3 md:px-5 py-2 w-max max-w-[calc(100vw-24px)] whitespace-nowrap"
        style={{
          background: 'rgba(17,17,20,0.78)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid rgba(255,255,255,0.09)',
        }}
      >
        {/* Logo */}
        <a
          href="#"
          className="flex items-center gap-1.5 shrink-0 min-h-[44px]"
          aria-label={tx(ui.aria.home, lang)}
          onClick={e => {
            e.preventDefault()
            onScrollToTop()
          }}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
            <rect x="3" y="3" width="13" height="18" rx="2" stroke="#F4F3EE" strokeWidth="1.5" />
            <rect x="8" y="7" width="5" height="1" rx="0.5" fill="#9A9890" />
            <rect x="8" y="10" width="5" height="1" rx="0.5" fill="#9A9890" />
            <circle cx="18" cy="6" r="3" fill="#FF4D1C" />
          </svg>
          <span className="hidden sm:inline text-sm font-medium tracking-tight text-bone">
            RunPlay
          </span>
        </a>

        {/* Links */}
        <div className="flex items-center gap-2 md:gap-4 text-[11px] md:text-sm">
          <a href="#gallery" className="text-muted hover:text-bone transition-colors min-h-[44px] flex items-center">
            {tx(ui.nav.index, lang)}
          </a>
          <a href="#stage" className="text-muted hover:text-bone transition-colors min-h-[44px] flex items-center">
            {tx(ui.nav.stage, lang)}
          </a>
          <a href="#method" className="text-muted hover:text-bone transition-colors min-h-[44px] flex items-center">
            {tx(ui.nav.method, lang)}
          </a>
        </div>

        {/* Language switcher */}
        <div className="flex items-center gap-0.5 ml-1 md:ml-2 rounded-full p-0.5" style={{ background: 'rgba(255,255,255,0.04)' }}>
          {langs.map(l => (
            <button
              key={l.code}
              onClick={() => setLang(l.code)}
              className="relative px-2 py-1 min-h-[44px] min-w-[40px] text-[10px] md:text-xs rounded-full transition-colors cursor-pointer flex items-center justify-center"
              style={{ color: lang === l.code ? '#F4F3EE' : '#9A9890' }}
            >
              {lang === l.code && (
                <motion.div
                  layoutId="lang-pill"
                  className="absolute inset-0 rounded-full"
                  style={{ background: 'rgba(255,255,255,0.1)' }}
                  transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
                />
              )}
              <span className="relative z-10">{l.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </header>
  )
}
