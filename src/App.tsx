import { useState, useEffect, useRef, useCallback } from 'react'
import { MotionConfig } from 'framer-motion'
import Lenis from 'lenis'
import { Nav } from './components/Nav'
import { Hero } from './components/Hero'
import { Gallery } from './components/Gallery'
import { Drawer } from './components/Drawer'
import { CommandIsland } from './components/CommandIsland'
import { Manifesto, SiteFooter } from './components/Manifesto'
import { exhibits } from './data'
import { useLang, tx, ui, langTagMap } from './i18n'
import type { Exhibit, WorkflowEdits } from './data'
import { useMediaQuery } from './hooks/useMediaQuery'

export default function App() {
  const { lang } = useLang()
  const lenisRef = useRef<Lenis | null>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const locked = useRef(false)
  const [drawerExhibit, setDrawerExhibit] = useState<Exhibit | null>(null)
  // Single source of truth for parameter edits, keyed by workflow id (shared by Hero + Drawer)
  const [edits, setEdits] = useState<WorkflowEdits>({})
  const [fromStudio, setFromStudio] = useState(false)
  // True from the moment the Drawer opens until its exit animation has fully completed.
  const [drawerPresent, setDrawerPresent] = useState(false)
  const [islandOpen, setIslandOpen] = useState(false)

  // Lenis smooth scroll (disabled for reduced-motion users; reacts to live preference changes)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  useEffect(() => {
    if (reduceMotion) return
    const lenis = new Lenis({ lerp: 0.1 })
    lenisRef.current = lenis
    if (locked.current) lenis.stop()
    let rafId = 0
    const raf = (time: number) => {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [reduceMotion])

  // Shared modal isolation: the Drawer (until its exit animation completes) and the
  // CommandIsland both lock Lenis + document overflow and make the page (incl. Nav) inert.
  const scrollLocked = drawerPresent || islandOpen
  useEffect(() => {
    if (!scrollLocked) return
    const main = mainRef.current
    locked.current = true
    lenisRef.current?.stop()
    document.documentElement.style.overflow = 'hidden'
    main?.setAttribute('inert', '')
    return () => {
      locked.current = false
      document.documentElement.style.overflow = ''
      main?.removeAttribute('inert')
      lenisRef.current?.start()
    }
  }, [scrollLocked])

  /** Remember the page element that opened the Drawer (CommandIsland restores its own focus). */
  const captureDrawerFocus = useCallback(() => {
    const el = document.activeElement
    previousFocus.current = el instanceof HTMLElement && mainRef.current?.contains(el) ? el : null
  }, [])

  const handleDrawerExited = useCallback(() => {
    setDrawerPresent(false)
    const el = previousFocus.current
    previousFocus.current = null
    // Wait for the inert attribute to be released before restoring focus.
    if (el) requestAnimationFrame(() => el.focus({ preventScroll: true }))
  }, [])

  useEffect(() => {
    document.documentElement.lang = langTagMap[lang]
    document.title = tx(ui.docTitle, lang)
  }, [lang])

  const scrollTo = useCallback((target: number | string) => {
    if (typeof target === 'number') {
      if (lenisRef.current) lenisRef.current.scrollTo(target, { duration: 1.1 })
      else window.scrollTo({ top: target })
      return
    }
    const el = document.querySelector<HTMLElement>(target)
    if (!el) return
    if (lenisRef.current) {
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
      lenisRef.current.scrollTo(el, { offset: -margin, duration: 1.1 })
    } else {
      el.scrollIntoView()
    }
  }, [])

  const handleEdit = useCallback((id: number, key: string, value: string) => {
    setEdits(e => ({ ...e, [id]: { ...e[id], [key]: value } }))
  }, [])

  const handleResetEdits = useCallback((id: number) => {
    setEdits(e => {
      if (!(id in e)) return e
      const next = { ...e }
      delete next[id]
      return next
    })
    setFromStudio(false)
  }, [])

  const handleOpenRemix = useCallback(
    (id: number) => {
      const ex = exhibits.find(e => e.id === id)
      if (!ex) return
      captureDrawerFocus()
      setFromStudio(Object.keys(edits[id] ?? {}).length > 0)
      setDrawerPresent(true)
      setDrawerExhibit(ex)
    },
    [edits, captureDrawerFocus],
  )

  const handleSelectExhibit = useCallback((exhibit: Exhibit) => {
    captureDrawerFocus()
    setFromStudio(false)
    setDrawerPresent(true)
    setDrawerExhibit(exhibit)
  }, [captureDrawerFocus])

  const handleClose = useCallback(() => setDrawerExhibit(null), [])

  return (
    <MotionConfig reducedMotion="user">
      <div ref={mainRef} className="min-h-screen overflow-x-clip bg-white text-ink">
        <Nav onScrollToTop={() => scrollTo(0)} onNavigate={hash => scrollTo(hash)} />
        <main>
          <Hero
            edits={edits}
            onEdit={handleEdit}
            onOpenRemix={handleOpenRemix}
            onExplore={() => scrollTo('#workflows')}
          />
          <Gallery onSelectExhibit={handleSelectExhibit} />
          <Manifesto />
        </main>
        <SiteFooter />
      </div>
      <CommandIsland hidden={drawerPresent} onSelect={handleSelectExhibit} onOpenChange={setIslandOpen} />
      <Drawer
        exhibit={drawerExhibit}
        onClose={handleClose}
        onExitComplete={handleDrawerExited}
        edits={edits}
        onEdit={handleEdit}
        onResetEdits={handleResetEdits}
        fromStudio={fromStudio}
      />
    </MotionConfig>
  )
}
