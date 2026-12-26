import { BadgeCheck, SlidersHorizontal, Globe, RefreshCw } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useLang, tx, ui } from '../i18n'
import type { Lang } from '../i18n'
import { Emblem } from './Logo'
import { langs } from './Nav'

const icons = { check: BadgeCheck, sliders: SlidersHorizontal, globe: Globe, refresh: RefreshCw } as const

export function Manifesto() {
  const { lang } = useLang()
  return <StandardStrip lang={lang} />
}

export function SiteFooter() {
  const { lang } = useLang()
  return <Footer lang={lang} />
}

function StandardStrip({ lang }: { lang: Lang }) {
  const reduce = useReducedMotion()
  return (
    <section id="manifesto" className="px-4 pb-24 md:px-6 md:pb-32">
      <div className="mx-auto max-w-[1200px]">
        <div className="max-w-2xl">
          <p className="text-[15px] font-semibold text-accent-ink">{tx(ui.manifesto.eyebrow, lang)}</p>
          <h2 className="display-2 mt-2 text-balance text-ink">{tx(ui.manifesto.title, lang)}</h2>
        </div>

        <ul className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 md:mt-14 lg:grid-cols-4 lg:gap-5">
          {ui.manifesto.items.map((item, i) => {
            const Icon = icons[item.icon]
            return (
              <motion.li
                key={item.icon}
                initial={reduce ? false : { opacity: 0, y: 16 }}
                whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={reduce ? { duration: 0 } : { duration: 0.6, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-[24px] bg-studio p-6 transition-colors duration-300 hover:bg-studio-hover md:p-7"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-[0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.06]">
                  <Icon size={20} strokeWidth={1.75} className="text-accent" aria-hidden="true" />
                </span>
                <h3 className="mt-6 text-[19px] font-semibold leading-snug tracking-[-0.015em] text-ink">
                  {tx(item.label, lang)}
                </h3>
                <p className="mt-2 text-pretty text-[15px] leading-relaxed text-ink-2">{tx(item.desc, lang)}</p>
              </motion.li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

function Footer({ lang }: { lang: Lang }) {
  const { setLang } = useLang()
  return (
    <footer className="border-t border-black/[0.06] bg-white px-4 pb-28 md:px-6">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <Emblem className="h-6 w-6" />
          <div>
            <p className="text-[15px] font-semibold tracking-[-0.01em] text-ink">RunPlay</p>
            <p className="text-[13px] text-ink-2">{tx(ui.footer.tagline, lang)}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 md:items-end">
          <div className="-ml-3 flex items-center md:ml-0 md:-mr-3">
            {langs.map((l, i) => (
              <span key={l.code} className="flex items-center">
                {i > 0 && <span className="text-[13px] text-black/20" aria-hidden="true">/</span>}
                <button
                  type="button"
                  lang={l.code === 'zh-tw' ? 'zh-TW' : l.code}
                  aria-pressed={lang === l.code}
                  aria-label={l.name}
                  onClick={() => setLang(l.code)}
                  className={`flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center px-2 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                    lang === l.code ? 'font-medium text-ink' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {l.label}
                </button>
              </span>
            ))}
          </div>
          <p className="text-[12px] text-ink-2">© 2026 RunPlay. {tx(ui.footer.rights, lang)}</p>
        </div>
      </div>
    </footer>
  )
}
