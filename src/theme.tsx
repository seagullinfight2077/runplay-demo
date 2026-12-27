import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

export type Theme = 'light' | 'dark'

interface ThemeContextType {
  theme: Theme
  setTheme: (t: Theme) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'dark',
  setTheme: () => {},
  toggleTheme: () => {},
})

/** Mirrored by the pre-paint script in index.html (?theme= → saved → dark) — keep the two in sync. */
export const THEME_KEY = 'runplay-theme'
const isTheme = (v: unknown): v is Theme => v === 'light' || v === 'dark'

const THEME_COLOR: Record<Theme, string> = { light: '#FFFFFF', dark: '#07080A' }
const FAVICON: Record<Theme, string> = { light: './favicon.png', dark: './favicon-night.png' }

function urlTheme(): Theme | null {
  try {
    const param = new URLSearchParams(window.location.search).get('theme')?.toLowerCase()
    return isTheme(param) ? param : null
  } catch {
    return null
  }
}

function initialTheme(): Theme {
  const fromUrl = urlTheme()
  if (fromUrl) return fromUrl
  try {
    const saved = window.localStorage.getItem(THEME_KEY)
    if (isTheme(saved)) return saved
  } catch { /* storage unavailable */ }
  return 'dark' // Night is the default edition
}

/** Removes the pre-JS Night poster background index.html puts on <html> (no-op if absent). */
export function clearBlackHolePrepaint() {
  const root = document.documentElement
  if (!root.hasAttribute('data-bh-prepaint')) return
  root.removeAttribute('data-bh-prepaint')
  const s = root.style
  s.backgroundImage = ''
  s.backgroundSize = ''
  s.backgroundPosition = ''
  s.backgroundRepeat = ''
  s.backgroundAttachment = ''
  s.minHeight = ''
}

/** Applies data-theme, favicon, and theme-color to the document. */
function applyTheme(t: Theme) {
  const root = document.documentElement
  root.dataset.theme = t
  root.style.colorScheme = t
  root.style.backgroundColor = '' // drop the pre-paint inline fallback; CSS tokens take over
  if (t === 'light') {
    // Day never shows or fetches black hole art: drop the Night pre-paint poster + preloads.
    clearBlackHolePrepaint()
    document.querySelectorAll('link[data-bh-preload]').forEach(l => l.remove())
  }
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = THEME_COLOR[t]
  const href = FAVICON[t]
  document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach(link => {
    if (link.getAttribute('href') !== href) link.setAttribute('href', href)
  })
}

/**
 * Only rewrites an existing ?theme= param (so a shared ?theme=dark link keeps
 * reflecting the user's choice); preserves lang and every other param + hash.
 */
function syncThemeToUrl(t: Theme) {
  try {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('theme') || url.searchParams.get('theme') === t) return
    url.searchParams.set('theme', t)
    window.history.replaceState(window.history.state, '', url)
  } catch { /* ignore */ }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(initialTheme)

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t)
    try { window.localStorage.setItem(THEME_KEY, t) } catch { /* storage unavailable */ }
    syncThemeToUrl(t)
  }, [])

  const toggleTheme = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme])

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // Back/forward navigation between URLs carrying different ?theme= values.
  useEffect(() => {
    const onPopState = () => {
      const t = urlTheme()
      if (t) setThemeState(t)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  return <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}
