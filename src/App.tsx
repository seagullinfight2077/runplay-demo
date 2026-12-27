import { useState, useEffect, useRef, useCallback } from 'react'
import { MotionConfig } from 'framer-motion'
import { Nav } from './components/Nav'
import { HeroStage } from './components/HeroStage'
import { FeaturedGallery } from './components/FeaturedGallery'
import { SignalMarquee } from './components/SignalMarquee'
import { SpatialWall, type WallTab } from './components/SpatialWall'
import { ModelUpdatesRadar } from './components/ModelUpdatesRadar'
import { ArticlesSection } from './components/ArticlesSection'
import { ArticleReader } from './components/ArticleReader'
import { McpPreview } from './components/McpPreview'
import { Wave1Boundary } from './components/Wave1Bits'
import { Drawer } from './components/Drawer'
import { CommandIsland } from './components/CommandIsland'
import { Manifesto, SiteFooter } from './components/Manifesto'
import { useLiveData } from './data'
import { useWave1, revealWave1, type RevealDetail } from './wave1'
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
  const { feed } = useWave1()
  const [readerId, setReaderId] = useState<string | null>(null)
  const [readerPresent, setReaderPresent] = useState(false)
  const [wallTab, setWallTab] = useState<{ tab: WallTab; n: number }>({ tab: 'playbooks', n: 0 })
  const readerArticle = (readerId && feed?.articles.find(a => a.id === readerId)) || null

  useEffect(() => {
    document.documentElement.lang = langTagMap[lang]
    document.title = tx(ui.docTitle, lang)
  }, [lang])

  const scrollLocked = drawerPresent || islandOpen || readerPresent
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
      if (hash === '#skills' || hash === '#signals') {
        // Both live in the Signals wall: pick the tab, then scroll once it has swapped.
        setWallTab(w => ({ tab: hash === '#skills' ? 'skills' : 'playbooks', n: w.n + 1 }))
        requestAnimationFrame(() => scrollTo('#signals'))
        return
      }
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

  const openArticle = useCallback((id: string) => {
    setReaderPresent(true)
    setReaderId(id)
  }, [])
  const closeArticle = useCallback(() => setReaderId(null), [])
  const handleReaderExited = useCallback(() => setReaderPresent(false), [])
  // A reader that fails to render must not leave the page locked + inert.
  const readerFailed = useCallback(() => {
    setReaderId(null)
    setReaderPresent(false)
  }, [])

  // ⌘K Wave-1 results: articles open the reader; updates / skills scroll to their row.
  const handleSelectWave1 = useCallback(
    (d: RevealDetail) => {
      if (d.kind === 'article') openArticle(d.id)
      else revealWave1(d)
    },
    [openArticle],
  )

  // Direct links / hash changes to #skills open the Signals wall on the Trending Skills tab.
  const ready = !!data
  useEffect(() => {
    if (!ready) return
    const onHash = () => {
      if (window.location.hash === '#skills') navigate('#skills')
    }
    const id = requestAnimationFrame(onHash)
    window.addEventListener('hashchange', onHash)
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener('hashchange', onHash)
    }
  }, [ready, navigate])

  const openSearch = useCallback(() => {
    window.dispatchEvent(new Event('runplay:search'))
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <p className="text-[17px] text-ink-2">{tx(ui.loading.title, lang)}</p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
        <p className="text-[17px] text-ink-2">{tx(ui.loading.error, lang)}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="btn-hardware rounded-full px-6 py-2 text-[15px] font-medium"
        >
          {tx(ui.loading.retry, lang)}
        </button>
      </div>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div ref={mainRef} className="min-h-screen overflow-x-clip bg-canvas text-ink">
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
          <Wave1Boundary anchorId="updates">
            <ModelUpdatesRadar />
          </Wave1Boundary>
          <Wave1Boundary anchorId="articles">
            <ArticlesSection onOpen={openArticle} />
          </Wave1Boundary>
          <FeaturedGallery data={data} onSelectItem={handleSelectItem} />
          <SpatialWall
            items={data.items}
            data={data}
            onSelectItem={handleSelectItem}
            tabRequest={wallTab}
          />
          <Wave1Boundary anchorId="mcp">
            <McpPreview />
          </Wave1Boundary>
          <Manifesto />
        </main>
        <SiteFooter />
      </div>
      <CommandIsland
        items={data.items}
        feed={feed}
        hidden={drawerPresent || readerPresent}
        onSelect={handleSelectItem}
        onSelectWave1={handleSelectWave1}
        onOpenChange={setIslandOpen}
      />
      <Wave1Boundary bare resetKey={readerId} onError={readerFailed}>
        <ArticleReader article={readerArticle} onClose={closeArticle} onExitComplete={handleReaderExited} />
      </Wave1Boundary>
      <Drawer
        item={drawerItem}
        seed={drawerSeed}
        onClose={handleClose}
        onExitComplete={handleDrawerExited}
      />
    </MotionConfig>
  )
}
