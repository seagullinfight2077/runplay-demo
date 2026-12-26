import { useLang, tx, ui } from '../i18n'
import type { Lang } from '../i18n'

export function Manifesto() {
  const { lang } = useLang()

  return (
    <>
      <ManifestoStrip lang={lang} />
      <Footer lang={lang} />
    </>
  )
}

function ManifestoStrip({ lang }: { lang: Lang }) {
  return (
    <section
      id="method"
      className="px-4 md:px-8 py-20 max-w-7xl mx-auto"
      style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}
    >
      <h2 className="font-serif text-3xl md:text-4xl text-bone tracking-[-0.02em] leading-[1.02] mb-12">
        {tx(ui.manifesto.title, lang)}
      </h2>

      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
        style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}
      >
        {ui.manifesto.items.map((item, i) => (
          <div
            key={i}
            className="py-6 sm:px-4 lg:px-6 first:sm:pl-0 last:lg:pr-0"
            style={{
              borderBottom: i < 2 ? '1px solid rgba(255,255,255,0.06)' : undefined,
              borderRight: undefined,
            }}
          >
            <div
              className="h-full"
              style={{
                borderRight:
                  i < 3 ? '1px solid rgba(255,255,255,0.06)' : undefined,
              }}
            >
              <span className="font-mono text-xs text-vermilion-aa block mb-3">
                {item.num}
              </span>
              <h3 className="text-sm font-medium text-bone mb-2">
                {tx(item.label, lang)}
              </h3>
              <p className="text-sm text-muted leading-relaxed pr-4">
                {tx(item.desc, lang)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function Footer({ lang }: { lang: Lang }) {
  const { setLang } = useLang()

  return (
    <footer
      className="px-4 md:px-8 py-10 max-w-7xl mx-auto"
      style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
            <rect x="3" y="3" width="13" height="18" rx="2" stroke="#F4F3EE" strokeWidth="1.5" />
            <circle cx="18" cy="6" r="3" fill="#FF4D1C" />
          </svg>
          <span className="text-sm text-muted">
            runplay.ai &mdash; {tx(ui.footer.tagline, lang)}
          </span>
        </div>

        {/* Quick lang switch */}
        <div className="flex items-center gap-1 text-xs text-muted">
          <button
            onClick={() => setLang('en')}
            className="hover:text-bone transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            EN
          </button>
          <span className="text-white/20">/</span>
          <button
            onClick={() => setLang('zh-tw')}
            className="hover:text-bone transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            繁中
          </button>
          <span className="text-white/20">/</span>
          <button
            onClick={() => setLang('es')}
            className="hover:text-bone transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            ES
          </button>
        </div>
      </div>
    </footer>
  )
}
