import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { MotionConfig } from 'framer-motion'
import { Nav } from './components/Nav'
import { PulseRadarHero } from './components/PulseRadarHero'
import { SignalMarquee } from './components/SignalMarquee'
import { SpatialWall } from './components/SpatialWall'
import { Drawer } from './components/Drawer'
import { CommandIsland } from './components/CommandIsland'
import { Manifesto, SiteFooter } from './components/Manifesto'
import { useLiveData } from './data'
import type { LiveItem } from './data'
import { useLang, tx, ui, langTagMap } from './i18n'

export default function App() {
  const { lang } = useLang()
  const { data, loading, error } = useLiveData()
  const mainRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const [drawerItem, setDrawerItem] = useState<LiveItem | null>(null)
  const [drawerPresent, setDrawerPresent] = useState(false)
  const [islandOpen, setIslandOpen] = useState(false)

  useEffect(() => {
    document.documentElement.lang = langTagMap[lang]
    document.title = tx(ui.docTitle, lang)
  }, [lang])

  const scrollLocked = drawerPresent || islandOpen
  useEffect(() => {
    if (!scrollLocked) return
    const main = mainRef.current
    document.documentElement.style.overflow = 'hidden'
    main?.setAttribute('inert', '')
    return () => {
      document.documentElement.style.overflow = ''
      main?.removeAttribute('inert')
    }
  }, [scrollLocked])

  const captureDrawerFocus = useCallback(() => {
    const el = document.activeElement
    previousFocus.current = el instanceof HTMLElement && mainRef.current?.contains(el) ? el : null
  }, [])

  const handleDrawerExited = useCallback(() => {
    setDrawerPresent(false)
    const el = previousFocus.current
    previousFocus.current = null
    if (el) requestAnimationFrame(() => el.focus({ preventScroll: true }))
  }, [])

  const handleSelectItem = useCallback((item: LiveItem) => {
    captureDrawerFocus()
    setDrawerPresent(true)
    setDrawerItem(item)
  }, [captureDrawerFocus])

  const handleClose = useCallback(() => setDrawerItem(null), [])

  const scrollTo = useCallback((target: number | string) => {
    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: 'smooth' })
      return
    }
    const el = document.querySelector<HTMLElement>(target)
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }, [])

  const openSearch = useCallback(() => {
    window.dispatchEvent(new Event('runplay:search'))
  }, [])

  const top24 = useMemo(() => {
    if (!data) return []
    return [...data.items].sort((a, b) => b.heatScore - a.heatScore).slice(0, 24)
  }, [data])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-[17px] text-ink-2">{tx(ui.loading.title, lang)}</p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white">
        <p className="text-[17px] text-ink-2">{tx(ui.loading.error, lang)}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-full bg-accent px-6 py-2 text-[15px] font-medium text-white"
        >
          {tx(ui.loading.retry, lang)}
        </button>
      </div>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div ref={mainRef} className="min-h-screen overflow-x-clip bg-white text-ink">
        <Nav
          totalItems={data.totalItems}
          onScrollToTop={() => scrollTo(0)}
          onNavigate={hash => scrollTo(hash)}
          onSearchOpen={openSearch}
        />
        <main>
          <PulseRadarHero
            items={top24}
            data={data}
            onSelectItem={handleSelectItem}
          />
          <SignalMarquee
            items={data.items}
            onSelectItem={handleSelectItem}
          />
          <SpatialWall
            items={data.items}
            data={data}
            onSelectItem={handleSelectItem}
          />
          <Manifesto />
        </main>
        <SiteFooter />
      </div>
      <CommandIsland
        items={data.items}
        hidden={drawerPresent}
        onSelect={handleSelectItem}
        onOpenChange={setIslandOpen}
      />
      <Drawer
        item={drawerItem}
        onClose={handleClose}
        onExitComplete={handleDrawerExited}
      />
    </MotionConfig>
  )
}
