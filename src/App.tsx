import { useState, useEffect, useRef, useCallback } from 'react'
import { MotionConfig } from 'framer-motion'
import Lenis from 'lenis'
import { FilmGrain } from './components/FilmGrain'
import { Nav } from './components/Nav'
import { Hero } from './components/Hero'
import { Gallery } from './components/Gallery'
import { Drawer } from './components/Drawer'
import { Manifesto } from './components/Manifesto'
import { exhibits } from './data'
import { useLang, tx, ui } from './i18n'
import type { Exhibit } from './data'

const langTagMap = { en: 'en', 'zh-tw': 'zh-TW', es: 'es' } as const

export default function App() {
  const { lang } = useLang()
  const lenisRef = useRef<Lenis | null>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const [drawerExhibit, setDrawerExhibit] = useState<Exhibit | null>(null)
  const [heroValues, setHeroValues] = useState<Record<string, string>>({})

  useEffect(() => {
    const lenis = new Lenis()
    lenisRef.current = lenis
    let rafId: number
    function raf(time: number) {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [])

  useEffect(() => {
    if (drawerExhibit) {
      lenisRef.current?.stop()
      document.documentElement.style.overflow = 'hidden'
    } else {
      lenisRef.current?.start()
      document.documentElement.style.overflow = ''
    }
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [drawerExhibit])

  useEffect(() => {
    if (drawerExhibit) {
      previousFocusRef.current = document.activeElement as HTMLElement | null
      mainRef.current?.setAttribute('inert', '')
    } else {
      mainRef.current?.removeAttribute('inert')
      previousFocusRef.current?.focus()
      previousFocusRef.current = null
    }
  }, [drawerExhibit])

  useEffect(() => {
    document.documentElement.lang = langTagMap[lang]
    document.title = tx(ui.docTitle, lang)
  }, [lang])

  const handleScrollToTop = useCallback(() => {
    lenisRef.current?.scrollTo(0, { duration: 1.2 })
  }, [])

  const handleOpenRemix = useCallback((id: number, values: Record<string, string>) => {
    setHeroValues(values)
    setDrawerExhibit(exhibits[id - 1])
  }, [])

  const handleSelectExhibit = useCallback((exhibit: Exhibit) => {
    setHeroValues({})
    setDrawerExhibit(exhibit)
  }, [])

  const handleCloseDrawer = useCallback(() => {
    setDrawerExhibit(null)
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <div ref={mainRef} className="min-h-screen bg-obsidian text-bone">
        <FilmGrain />
        <Nav onScrollToTop={handleScrollToTop} />
        <Hero onOpenRemix={handleOpenRemix} />
        <Gallery onSelectExhibit={handleSelectExhibit} />
        <Manifesto />
      </div>
      <Drawer
        exhibit={drawerExhibit}
        onClose={handleCloseDrawer}
        initialValues={heroValues}
      />
    </MotionConfig>
  )
}
