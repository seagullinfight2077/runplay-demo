import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'en' | 'zh-tw' | 'es'
export type T = Record<Lang, string>

interface LangContextType {
  lang: Lang
  setLang: (l: Lang) => void
}

const LangContext = createContext<LangContextType>({ lang: 'en', setLang: () => {} })

const LANG_KEY = 'runplay-lang'
const isLang = (v: unknown): v is Lang => v === 'en' || v === 'zh-tw' || v === 'es'

function syncLangToUrl(l: Lang) {
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('lang', l)
    window.history.replaceState(null, '', url)
  } catch { /* ignore */ }
}

function initialLang(): Lang {
  try {
    const param = new URLSearchParams(window.location.search).get('lang')?.toLowerCase()
    if (isLang(param)) return param
  } catch { /* ignore */ }
  try {
    const saved = window.localStorage.getItem(LANG_KEY)
    if (isLang(saved)) return saved
  } catch { /* ignore */ }
  return 'en'
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try { window.localStorage.setItem(LANG_KEY, l) } catch { /* ignore */ }
    syncLangToUrl(l)
  }, [])

  useEffect(() => {
    syncLangToUrl(lang)
    const onPopState = () => {
      try {
        const param = new URLSearchParams(window.location.search).get('lang')?.toLowerCase()
        if (isLang(param) && param !== lang) setLang(param)
      } catch { /* ignore */ }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [lang, setLang])

  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>
}

export function useLang() {
  return useContext(LangContext)
}

export function tx(t: T, lang: Lang): string {
  return t[lang]
}

export function resolveDefault(val: string | T, lang: Lang): string {
  return typeof val === 'string' ? val : tx(val, lang)
}

export const langTagMap = { en: 'en', 'zh-tw': 'zh-TW', es: 'es' } as const

export const ui = {
  nav: {
    radar: { en: 'Radar', 'zh-tw': '雷達', es: 'Radar' } as T,
    wall: { en: 'Spatial Wall', 'zh-tw': '空間牆', es: 'Muro Espacial' } as T,
    manifesto: { en: 'Manifesto', 'zh-tw': '宣言', es: 'Manifiesto' } as T,
    language: { en: 'Language', 'zh-tw': '語言', es: 'Idioma' } as T,
    mobileJump: { en: 'Jump to section', 'zh-tw': '快速跳轉', es: 'Ir a sección' } as T,
  },
  hero: {
    telemetry: {
      en: '● {n} LIVE SIGNALS · {s} GLOBAL PLATFORMS · SNAPSHOT {d}',
      'zh-tw': '● {n} 筆即時訊號 · {s} 個全球平台 · 快照 {d}',
      es: '● {n} SEÑALES EN VIVO · {s} PLATAFORMAS GLOBALES · INSTANTÁNEA {d}',
    } as T,
    headline: {
      en: 'The global AI pulse. Ready to Run.',
      'zh-tw': '全球 AI 脈搏，一鍵 Run 起來。',
      es: 'El pulso global de la IA. Listo para Run.',
    } as T,
    subheadline: {
      en: 'RunPlay scans GitHub, Hacker News, Hugging Face, Dev.to, and Zenn daily — so you can remix and run real AI workflows in seconds.',
      'zh-tw': 'RunPlay 每日掃描 GitHub、Hacker News、Hugging Face、Dev.to 與 Zenn，讓你幾秒內就能混搭並執行真實 AI 工作流程。',
      es: 'RunPlay escanea GitHub, Hacker News, Hugging Face, Dev.to y Zenn a diario para que puedas mezclar y ejecutar flujos de IA reales en segundos.',
    } as T,
    ctaPrimary: { en: '▶ Run Live', 'zh-tw': '▶ 立即 Run 起來', es: '▶ Run en vivo' } as T,
    ctaSecondary: { en: 'Play Demo', 'zh-tw': '搶先 Play 看看', es: 'Play Demo' } as T,
    runPlaybook: { en: 'Run Playbook →', 'zh-tw': '一鍵 Run 起來 →', es: 'Run Playbook →' } as T,
    openOriginal: { en: 'Original ↗', 'zh-tw': '原始來源 ↗', es: 'Original ↗' } as T,
    legendLabel: { en: 'Live platforms', 'zh-tw': '即時平台', es: 'Plataformas en vivo' } as T,
  },
  marquee: {
    label: { en: 'Live signal feed', 'zh-tw': '即時訊號跑馬燈', es: 'Feed de señales en vivo' } as T,
  },
  wall: {
    eyebrow: { en: 'Live Signals', 'zh-tw': '即時訊號', es: 'Señales en vivo' } as T,
    title: {
      en: 'Every signal, one wall.',
      'zh-tw': '所有訊號，一面牆搞定。',
      es: 'Todas las señales, un solo muro.',
    } as T,
    subtitle: {
      en: '{enriched} of {total} live signals enriched — from {sources} global platforms, scanned daily and ready to remix.',
      'zh-tw': '{total} 筆即時訊號中已強化 {enriched} 筆 — 來自 {sources} 個全球平台，每日掃描可立即混搭。',
      es: '{enriched} de {total} señales en vivo enriquecidas — de {sources} plataformas globales, escaneadas a diario y listas para mezclar.',
    } as T,
    all: { en: 'All', 'zh-tw': '全部', es: 'Todos' } as T,
    allSources: { en: 'All Sources', 'zh-tw': '所有來源', es: 'Todas las fuentes' } as T,
    viewWall: { en: 'Spatial Wall', 'zh-tw': '空間牆', es: 'Muro Espacial' } as T,
    viewIndex: { en: 'Fast Index', 'zh-tw': '高速清單', es: 'Índice rápido' } as T,
    thTitle: { en: 'Title', 'zh-tw': '標題', es: 'Título' } as T,
    thCategory: { en: 'Category', 'zh-tw': '類別', es: 'Categoría' } as T,
    thMetric: { en: 'Metric', 'zh-tw': '指標', es: 'Métrica' } as T,
    showAll: { en: 'Show all {n} live signals', 'zh-tw': '顯示全部 {n} 筆真實訊號', es: 'Mostrar las {n} señales en vivo' } as T,
    showTop: { en: 'Show top {n}', 'zh-tw': '顯示前 {n} 筆', es: 'Mostrar las {n} principales' } as T,
    runPlaybook: { en: 'Run Playbook', 'zh-tw': '一鍵 Run 起來', es: 'Run Playbook' } as T,
    filterLabel: { en: 'Filter by category', 'zh-tw': '依類別篩選', es: 'Filtrar por categoría' } as T,
    sourceLabel: { en: 'Filter by source', 'zh-tw': '依來源篩選', es: 'Filtrar por fuente' } as T,
    viewLabel: { en: 'View mode', 'zh-tw': '檢視模式', es: 'Modo de vista' } as T,
  },
  manifesto: {
    eyebrow: { en: 'The RunPlay Standard', 'zh-tw': 'RunPlay 品質標準', es: 'El estándar RunPlay' } as T,
    title: {
      en: 'Built to be trusted.',
      'zh-tw': '值得信賴，才值得收藏。',
      es: 'Diseñado para inspirar confianza.',
    } as T,
    items: [
      {
        icon: 'check',
        label: { en: 'Real-World Tested', 'zh-tw': '真實環境實測', es: 'Probado en el mundo real' } as T,
        desc: {
          en: 'Every workflow is built from real data sourced live from GitHub, Hacker News, Hugging Face, Dev.to, and Zenn.',
          'zh-tw': '每套流程都來自 GitHub、Hacker News、Hugging Face、Dev.to 與 Zenn 的即時真實數據。',
          es: 'Cada flujo se construye con datos reales de GitHub, Hacker News, Hugging Face, Dev.to y Zenn.',
        } as T,
      },
      {
        icon: 'sliders',
        label: { en: 'Instant Remix', 'zh-tw': '即時調整', es: 'Remix al instante' } as T,
        desc: {
          en: 'Change a few fields and the workflow adapts to your business, your data, your voice.',
          'zh-tw': '改幾個欄位，流程就貼合你的業務、你的資料與你的語氣。',
          es: 'Cambia unos campos y el flujo se adapta a tu negocio, tus datos y tu estilo.',
        } as T,
      },
      {
        icon: 'globe',
        label: { en: 'Works Everywhere', 'zh-tw': '隨處可用', es: 'Funciona en todas partes' } as T,
        desc: {
          en: 'Open in ChatGPT, Claude, or Grok — or download a SKILL.md for Claude Code and Codex.',
          'zh-tw': '一鍵在 ChatGPT、Claude 或 Grok 開啟，也能下載 SKILL.md 給 Claude Code 與 Codex 使用。',
          es: 'Ábrelo en ChatGPT, Claude o Grok, o descarga un SKILL.md para Claude Code y Codex.',
        } as T,
      },
      {
        icon: 'refresh',
        label: { en: 'Updated Daily & Live', 'zh-tw': '每日即時更新', es: 'Actualizado a diario' } as T,
        desc: {
          en: 'AI moves fast. We scan GitHub, Hacker News, Hugging Face, Dev.to, and Zenn daily to surface, verify, and refresh every workflow.',
          'zh-tw': 'AI 變化以天計算，我們每日追蹤 GitHub、Hacker News、Hugging Face、Dev.to 與 Zenn，即時更新並重新驗證每套流程。',
          es: 'La IA avanza cada día. Monitoreamos GitHub, Hacker News, Hugging Face, Dev.to y Zenn a diario para verificar y actualizar cada flujo.',
        } as T,
      },
    ] as const,
  },
  island: {
    prompt: {
      en: 'What do you want AI to run?...',
      'zh-tw': '告訴我你想用 AI 做什麼...',
      es: '¿Qué quieres que ejecute la IA?...',
    } as T,
    dialogLabel: { en: 'AI signal search', 'zh-tw': 'AI 訊號搜尋', es: 'Búsqueda de señales IA' } as T,
    searchLabel: { en: 'Search live signals', 'zh-tw': '搜尋即時訊號', es: 'Buscar señales en vivo' } as T,
    placeholder: {
      en: 'Search 72 live signals across all platforms…',
      'zh-tw': '搜尋 72 筆即時訊號…',
      es: 'Buscar 72 señales en vivo en todas las plataformas…',
    } as T,
    clear: { en: 'Clear search', 'zh-tw': '清除搜尋', es: 'Borrar búsqueda' } as T,
    results: { en: 'Matching signals', 'zh-tw': '符合的訊號', es: 'Señales coincidentes' } as T,
    noResults: {
      en: 'No signals match. Try "agent", "GitHub", or "LLM".',
      'zh-tw': '沒有符合的訊號，試試「agent」、「GitHub」或「LLM」。',
      es: 'Sin coincidencias. Prueba "agent", "GitHub" o "LLM".',
    } as T,
    count: { en: '{n} matches', 'zh-tw': '{n} 個結果', es: '{n} resultados' } as T,
    hintNavigate: { en: 'navigate', 'zh-tw': '選擇', es: 'navegar' } as T,
    hintOpen: { en: 'open', 'zh-tw': '開啟', es: 'abrir' } as T,
    hintClose: { en: 'close', 'zh-tw': '關閉', es: 'cerrar' } as T,
    open: { en: 'Open signal search', 'zh-tw': '開啟訊號搜尋', es: 'Abrir búsqueda de señales' } as T,
  },
  drawer: {
    openOriginal: { en: 'Open Original Source ↗', 'zh-tw': '開啟原始來源 ↗', es: 'Abrir fuente original ↗' } as T,
    copyPrompt: { en: 'Copy Prompt', 'zh-tw': '複製指令', es: 'Copiar prompt' } as T,
    copied: { en: 'Copied', 'zh-tw': '已複製', es: 'Copiado' } as T,
    openIn: { en: 'Open in', 'zh-tw': '在以下工具開啟', es: 'Abrir en' } as T,
    downloadSkill: { en: 'Download SKILL.md', 'zh-tw': '下載 SKILL.md', es: 'Descargar SKILL.md' } as T,
    skillHint: {
      en: 'Ready for Claude Code and Codex.',
      'zh-tw': '可直接用於 Claude Code 與 Codex。',
      es: 'Listo para Claude Code y Codex.',
    } as T,
    remixEngine: { en: 'Remix Engine', 'zh-tw': '混搭引擎', es: 'Motor de Remix' } as T,
    customize: { en: 'Make it yours', 'zh-tw': '調整成你的版本', es: 'Hazlo tuyo' } as T,
    pendingTitle: { en: 'Quick Start Prompt', 'zh-tw': '快速啟動指令', es: 'Prompt de inicio rápido' } as T,
    pendingHint: {
      en: 'This item hasn\'t been fully enriched yet — but you can still customize and run it right now.',
      'zh-tw': '此項目尚未完整強化，但你仍可立即自訂並執行。',
      es: 'Este ítem aún no está completamente enriquecido, pero puedes personalizarlo y ejecutarlo ahora mismo.',
    } as T,
    goalLabel: { en: 'Your goal / context', 'zh-tw': '你的目標 / 情境', es: 'Tu objetivo / contexto' } as T,
    goalPlaceholder: {
      en: 'What do you want to achieve with this?',
      'zh-tw': '你想用這個達成什麼目標？',
      es: '¿Qué quieres lograr con esto?',
    } as T,
    promptPreview: { en: 'Prompt preview', 'zh-tw': '指令預覽', es: 'Vista previa del prompt' } as T,
    toastLong: { en: 'Prompt copied. Paste it into', 'zh-tw': '指令已複製，請直接貼到', es: 'Prompt copiado. Pégalo en' } as T,
    toastClipboardError: {
      en: 'Couldn\'t copy automatically. Please copy the prompt manually.',
      'zh-tw': '無法自動複製，請手動複製指令。',
      es: 'No se pudo copiar. Copia el prompt manualmente.',
    } as T,
    toastDownloaded: { en: 'SKILL.md downloaded.', 'zh-tw': 'SKILL.md 已下載。', es: 'SKILL.md descargado.' } as T,
    reset: { en: 'Reset', 'zh-tw': '還原預設', es: 'Restablecer' } as T,
    source: { en: 'Source', 'zh-tw': '來源', es: 'Fuente' } as T,
    heat: { en: 'Heat', 'zh-tw': '熱度', es: 'Calor' } as T,
    published: { en: 'Published', 'zh-tw': '發布日期', es: 'Publicado' } as T,
    author: { en: 'Author', 'zh-tw': '作者', es: 'Autor' } as T,
  },
  footer: {
    tagline: {
      en: 'Real-time AI signals from across the globe.',
      'zh-tw': '來自全球的即時 AI 訊號。',
      es: 'Señales de IA en tiempo real de todo el mundo.',
    } as T,
    rights: { en: 'All rights reserved.', 'zh-tw': '版權所有。', es: 'Todos los derechos reservados.' } as T,
  },
  aria: {
    close: { en: 'Close', 'zh-tw': '關閉', es: 'Cerrar' } as T,
    home: { en: 'RunPlay home', 'zh-tw': 'RunPlay 首頁', es: 'Inicio de RunPlay' } as T,
    primaryNav: { en: 'Primary', 'zh-tw': '主要導覽', es: 'Principal' } as T,
  },
  docTitle: {
    en: 'RunPlay — The global AI pulse',
    'zh-tw': 'RunPlay — 全球 AI 脈搏',
    es: 'RunPlay — El pulso global de la IA',
  } as T,
  loading: {
    title: { en: 'Loading live signals…', 'zh-tw': '正在載入即時訊號…', es: 'Cargando señales en vivo…' } as T,
    error: { en: 'Failed to load signals', 'zh-tw': '訊號載入失敗', es: 'Error al cargar las señales' } as T,
    retry: { en: 'Retry', 'zh-tw': '重試', es: 'Reintentar' } as T,
  },
}
