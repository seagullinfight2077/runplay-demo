import { useState, useEffect, useRef, useCallback } from 'react'
import { MotionConfig } from 'framer-motion'
import Lenis from 'lenis'
import { Nav } from './components/Nav'
import { Hero } from './components/Hero'
import { Gallery } from './components/Gallery'
import { Drawer } from './components/Drawer'
import { Manifesto, SiteFooter } from './components/Manifesto'
import { exhibits } from './data'
import { useLang, tx, ui, langTagMap } from './i18n'
import type { Exhibit, WorkflowEdits } from './data'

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

  // Lenis smooth scroll (disabled for reduced-motion users)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) return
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
  }, [])

  // Lock scroll + inert background as soon as the drawer opens. Released only
  // once the exit animation finishes (onExitComplete), not when state flips.
  useEffect(() => {
    if (!drawerExhibit || locked.current) return
    locked.current = true
    previousFocus.current = document.activeElement as HTMLElement | null
    lenisRef.current?.stop()
    document.documentElement.style.overflow = 'hidden'
    mainRef.current?.setAttribute('inert', '')
  }, [drawerExhibit])

  const releaseLock = useCallback(() => {
    if (!locked.current) return
    locked.current = false
    document.documentElement.style.overflow = ''
    mainRef.current?.removeAttribute('inert')
    lenisRef.current?.start()
    previousFocus.current?.focus({ preventScroll: true })
    previousFocus.current = null
  }, [])

  // Safety net: release if App unmounts while locked
  useEffect(() => releaseLock, [releaseLock])

  useEffect(() => {
    document.documentElement.lang = langTagMap[lang]
    document.title = tx(ui.docTitle, lang)
  }, [lang])

  const scrollTo = useCallback((target: number | string) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: 0, duration: 1.1 })
    } else if (typeof target === 'number') {
      window.scrollTo({ top: target })
    } else {
      document.querySelector(target)?.scrollIntoView()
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
      setFromStudio(Object.keys(edits[id] ?? {}).length > 0)
      setDrawerExhibit(exhibits.find(e => e.id === id) ?? null)
    },
    [edits],
  )

  const handleSelectExhibit = useCallback((exhibit: Exhibit) => {
    setFromStudio(false)
    setDrawerExhibit(exhibit)
  }, [])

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
      <Drawer
        exhibit={drawerExhibit}
        onClose={handleClose}
        onExitComplete={releaseLock}
        edits={edits}
        onEdit={handleEdit}
        onResetEdits={handleResetEdits}
        fromStudio={fromStudio}
      />
    </MotionConfig>
  )
}
