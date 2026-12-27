import { useState, useEffect, useRef, useCallback } from 'react'
import { MotionConfig } from 'framer-motion'
import { Nav } from './components/Nav'
import { HeroStage } from './components/HeroStage'
import { FeaturedGallery } from './components/FeaturedGallery'
import { SignalMarquee } from './components/SignalMarquee'
import { SpatialWall } from './components/SpatialWall'
import { Drawer } from './components/Drawer'
import { CommandIsland } from './components/CommandIsland'
import { Manifesto, SiteFooter } from './components/Manifesto'
import { BlackHoleHorizonCanvas } from './components/BlackHoleHorizonCanvas'
import { HorizonAperture } from './components/HorizonAperture'
import { useLiveData } from './data'
import type { LiveItem } from './data'
import { useLang, tx, ui, langTagMap } from './i18n'

export default function App() {
  const { lang } = useLang()
  const { data, loading, error } = useLiveData()
  const mainRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const [drawerItem, setDrawerItem] = useState<LiveItem | null>(null)
  const [drawerSeed, setDrawerSeed] = useState<Record<string, string> | null>(null)
  const [drawerPresent, setDrawerPresent] = useState(false)
  const [islandOpen, setIslandOpen] = useState(false)
  const [studioNonce, setStudioNonce] = useState(0)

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

  const handleSelectItem = useCallback((item: LiveItem, overrides?: Record<string, string>) => {
    captureDrawerFocus()
    setDrawerPresent(true)
    setDrawerSeed(overrides && Object.keys(overrides).length > 0 ? overrides : null)
    setDrawerItem(item)
  }, [captureDrawerFocus])

  const handleClose = useCallback(() => setDrawerItem(null), [])

  const scrollTo = useCallback((target: number | string) => {
    if (typeof target === 'number') {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' })
      return
    }
    const el = document.querySelector<HTMLElement>(target)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })
  }, [])

  const navigate = useCallback(
    (hash: string) => {
      if (hash === '#studio') {
        // Switch the Unified Stage back to Live Studio first, then scroll once the panel has swapped.
        setStudioNonce(n => n + 1)
        requestAnimationFrame(() => scrollTo(hash))
        return
      }
      scrollTo(hash)
    },
    [scrollTo],
  )

  const openSearch = useCallback(() => {
    window.dispatchEvent(new Event('runplay:search'))
  }, [])

  // Night: the fixed black hole stage (poster underlay → canvas) is mounted for
  // every state, so the loading / error screens sit transparently over it and
  // the hero never starts from a black screen. Renders nothing in Day.
  const backdrop = <BlackHoleHorizonCanvas />

  if (loading) {
    return (
      <>
        {backdrop}
        <div className="relative z-[1] flex min-h-screen items-center justify-center bg-canvas dark:bg-transparent">
          <p className="bh-glass text-[17px] text-ink-2 dark:rounded-full dark:px-6 dark:py-3">{tx(ui.loading.title, lang)}</p>
        </div>
      </>
    )
  }

  if (error || !data) {
    return (
      <>
        {backdrop}
        <div className="relative z-[1] flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas dark:bg-transparent">
          <div className="bh-glass flex flex-col items-center gap-4 dark:rounded-3xl dark:px-8 dark:py-6">
            <p className="text-[17px] text-ink-2">{tx(ui.loading.error, lang)}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-hardware rounded-full px-6 py-2 text-[15px] font-medium"
            >
              {tx(ui.loading.retry, lang)}
            </button>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      {/* Night only: fixed scroll-scrubbed black hole behind all content (renders nothing in Day). */}
      {backdrop}
      <MotionConfig reducedMotion="user">
        <div ref={mainRef} className="relative z-[1] min-h-screen overflow-x-clip bg-canvas text-ink dark:bg-transparent">
          <Nav
            onScrollToTop={() => scrollTo(0)}
            onNavigate={navigate}
            onSearchOpen={openSearch}
          />
          <main>
            <HeroStage data={data} studioNonce={studioNonce} onOpenRemix={handleSelectItem} />
            <SignalMarquee
              items={data.items}
              onSelectItem={handleSelectItem}
            />
            {/* Night-only Horizon Apertures (render nothing in Day): open windows onto the descent. */}
            <HorizonAperture label={tx(ui.horizon.accretionCurve, lang)} variant="wide" />
            <FeaturedGallery data={data} onSelectItem={handleSelectItem} />
            <HorizonAperture label={tx(ui.horizon.horizonSkim, lang)} align="right" />
            <SpatialWall
              items={data.items}
              data={data}
              onSelectItem={handleSelectItem}
            />
            <HorizonAperture
              label={`${tx(ui.horizon.photonSphere, lang)} · ${tx(ui.horizon.lensedStarlight, lang)}`}
              short={tx(ui.horizon.photonSphere, lang)}
            />
            <Manifesto />
            <HorizonAperture
              label={`${tx(ui.horizon.singularity, lang)} · ${tx(ui.horizon.lensingRing, lang)}`}
              short={tx(ui.horizon.singularity, lang)}
              variant="finale"
              align="right"
            />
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
          seed={drawerSeed}
          onClose={handleClose}
          onExitComplete={handleDrawerExited}
        />
      </MotionConfig>
    </>
  )
}
