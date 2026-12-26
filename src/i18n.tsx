import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

export type Lang = 'en' | 'zh-tw' | 'es'
export type T = Record<Lang, string>

interface LangContextType {
  lang: Lang
  setLang: (l: Lang) => void
}

const LangContext = createContext<LangContextType>({
  lang: 'en',
  setLang: () => {},
})

const LANG_KEY = 'runplay-lang'
const isLang = (v: unknown): v is Lang => v === 'en' || v === 'zh-tw' || v === 'es'

/** URL ?lang= wins (deep links), then the saved choice, then English. */
function initialLang(): Lang {
  try {
    const param = new URLSearchParams(window.location.search).get('lang')?.toLowerCase()
    if (isLang(param)) return param
  } catch {
    /* ignore */
  }
  try {
    const saved = window.localStorage.getItem(LANG_KEY)
    if (isLang(saved)) return saved
  } catch {
    /* storage unavailable (private mode, blocked cookies) */
  }
  return 'en'
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try {
      window.localStorage.setItem(LANG_KEY, l)
    } catch {
      /* ignore */
    }
  }, [])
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
    studio: { en: 'Live Studio', 'zh-tw': '即時工作室', es: 'Estudio en vivo' } as T,
    workflows: { en: 'Workflows', 'zh-tw': '工作流程', es: 'Flujos' } as T,
    standard: { en: 'Standard', 'zh-tw': '品質標準', es: 'Estándar' } as T,
    language: { en: 'Language', 'zh-tw': '語言', es: 'Idioma' } as T,
    mobileJump: { en: 'Jump to section', 'zh-tw': '快速跳轉', es: 'Ir a sección' } as T,
  },
  hero: {
    /** `{n}` is replaced by the animated rolling counter. */
    ticker: {
      en: '{n}+ runs today · 3 languages · 100% verified',
      'zh-tw': '今日已執行 {n}+ 次 · 三語同步 · 實測驗證',
      es: '{n}+ ejecuciones hoy · 3 idiomas · 100% verificado',
    } as T,
    headlinePrefix: { en: 'AI that actually', 'zh-tw': '讓 AI 真正為你', es: 'IA que realmente' } as T,
    headlinePhrases: [
      { en: 'hunts GitHub skills', 'zh-tw': '掃描開源情報', es: 'rastrea skills en GitHub' },
      { en: 'organizes your books', 'zh-tw': '整理月結帳本', es: 'ordena tus facturas' },
      { en: 'briefs your morning', 'zh-tw': '產出晨間簡報', es: 'resume tu mañana' },
      { en: 'reviews your code', 'zh-tw': '審查專案架構', es: 'audita tu código' },
    ] as T[],
    headline: {
      en: 'AI that actually works for you.',
      'zh-tw': '讓 AI 真正為你工作。',
      es: 'IA que realmente trabaja para ti.',
    } as T,
    subtitle: {
      en: 'Real-world workflows tested by top builders. Customize in seconds, run anywhere.',
      'zh-tw': '精選全球實測有效的 AI 工作流程。填兩個參數，幾秒鐘就能直接上手。',
      es: 'Flujos reales probados por creadores líderes. Personaliza en segundos y ejecútalos donde quieras.',
    } as T,
    ctaPrimary: { en: 'Explore Workflows', 'zh-tw': '探索工作流程', es: 'Explorar flujos' } as T,
    ctaSecondary: { en: 'Play Demo', 'zh-tw': '搶先 Play 看看', es: 'Jugar demo' } as T,
  },
  console: {
    label: { en: 'Live Studio', 'zh-tw': '即時工作室', es: 'Estudio en vivo' } as T,
    live: { en: 'Live', 'zh-tw': '即時', es: 'En vivo' } as T,
    chooseWorkflow: { en: 'Choose a workflow', 'zh-tw': '選擇工作流程', es: 'Elige un flujo' } as T,
    customize: { en: 'Customize', 'zh-tw': '自訂參數', es: 'Personaliza' } as T,
    customizeHint: {
      en: 'Edit any field — the prompt updates instantly.',
      'zh-tw': '修改欄位，指令即時更新。',
      es: 'Edita cualquier campo: el prompt se actualiza al instante.',
    } as T,
    preview: { en: 'Your prompt', 'zh-tw': '你的專屬指令', es: 'Tu prompt' } as T,
    copy: { en: 'Copy Prompt', 'zh-tw': '複製指令', es: 'Copiar prompt' } as T,
    copied: { en: 'Copied', 'zh-tw': '已複製', es: 'Copiado' } as T,
    openRemix: { en: 'Open Full Remix', 'zh-tw': '開啟完整編輯', es: 'Abrir Remix completo' } as T,
    step: { en: 'Step', 'zh-tw': '步驟', es: 'Paso' } as T,
    run: { en: '▶ Run Live', 'zh-tw': '▶ 立即 Run 起來', es: '▶ Ejecutar en vivo' } as T,
    running: { en: 'Running...', 'zh-tw': '執行中...', es: 'Ejecutando...' } as T,
    runAgain: { en: '↻ Run Again', 'zh-tw': '↻ 再跑一次', es: '↻ Ejecutar de nuevo' } as T,
    viewLabel: { en: 'Console view', 'zh-tw': '主控台檢視', es: 'Vista de consola' } as T,
    viewPrompt: { en: 'Prompt View', 'zh-tw': '指令檢視', es: 'Vista del prompt' } as T,
    viewOutput: { en: 'Live Output', 'zh-tw': '即時輸出', es: 'Resultado en vivo' } as T,
    outputTitle: { en: 'Live output', 'zh-tw': '即時輸出', es: 'Resultado en vivo' } as T,
    outputEmpty: {
      en: 'Press “Run Live” to stream a sample result built from your parameters.',
      'zh-tw': '按下「立即 Run 起來」，即可依你的參數即時產出範例結果。',
      es: 'Pulsa «Ejecutar en vivo» para ver un resultado de ejemplo creado con tus parámetros.',
    } as T,
    statusIdle: { en: 'Ready', 'zh-tw': '待命中', es: 'Listo' } as T,
    statusRunning: { en: 'Running', 'zh-tw': '執行中', es: 'Ejecutando' } as T,
    statusDone: { en: 'Done', 'zh-tw': '完成', es: 'Completado' } as T,
    announceRunning: {
      en: 'Simulation running.',
      'zh-tw': '模擬執行中。',
      es: 'Simulación en curso.',
    } as T,
    announceDone: {
      en: 'Simulation complete. Live output is ready.',
      'zh-tw': '模擬完成，即時輸出已就緒。',
      es: 'Simulación completada. El resultado está listo.',
    } as T,
  },
  sim: {
    perWeek: { en: '/wk', 'zh-tw': '/週', es: '/sem' } as T,
    trending: { en: 'Trending', 'zh-tw': '熱門', es: 'Tendencia' } as T,
    skillReady: { en: 'SKILL.md ready', 'zh-tw': 'SKILL.md 已就緒', es: 'SKILL.md listo' } as T,
    stars: { en: 'stars', 'zh-tw': '顆星', es: 'estrellas' } as T,
    colDate: { en: 'Date', 'zh-tw': '日期', es: 'Fecha' } as T,
    colVendor: { en: 'Vendor', 'zh-tw': '商家', es: 'Proveedor' } as T,
    colCategory: { en: 'Category', 'zh-tw': '類別', es: 'Categoría' } as T,
    colAmount: { en: 'Amount', 'zh-tw': '金額', es: 'Importe' } as T,
    monthlyTotal: { en: 'Monthly total', 'zh-tw': '本月合計', es: 'Total mensual' } as T,
    source: { en: 'Source', 'zh-tw': '來源', es: 'Fuente' } as T,
    rate: { en: 'Rate', 'zh-tw': '匯率', es: 'Tipo' } as T,
    play: { en: 'Play brief', 'zh-tw': '播放簡報', es: 'Reproducir resumen' } as T,
    pause: { en: 'Pause brief', 'zh-tw': '暫停簡報', es: 'Pausar resumen' } as T,
    seek: { en: 'Brief position', 'zh-tw': '簡報播放位置', es: 'Posición del resumen' } as T,
    of: { en: 'of', 'zh-tw': '／', es: 'de' } as T,
    chapters: { en: 'Chapters', 'zh-tw': '章節', es: 'Capítulos' } as T,
    elapsed: { en: 'Elapsed', 'zh-tw': '耗時', es: 'Tiempo' } as T,
    noRate: { en: 'No demo rate for {code} · shown in USD', 'zh-tw': '{code} 暫無示範匯率 · 以 USD 顯示', es: 'Sin tipo de demo para {code} · en USD' } as T,
    waveform: { en: 'Audio brief waveform', 'zh-tw': '語音簡報波形', es: 'Forma de onda del resumen' } as T,
  },
  island: {
    prompt: {
      en: 'What do you want AI to run?...',
      'zh-tw': '告訴我你想用 AI 做什麼...',
      es: '¿Qué quieres que ejecute la IA?...',
    } as T,
    dialogLabel: { en: 'AI workflow matcher', 'zh-tw': 'AI 工作流程配對', es: 'Buscador de flujos de IA' } as T,
    searchLabel: { en: 'Search workflows', 'zh-tw': '搜尋工作流程', es: 'Buscar flujos' } as T,
    placeholder: {
      en: 'Describe a task, tool, or result…',
      'zh-tw': '描述任務、工具或想要的成果…',
      es: 'Describe una tarea, herramienta o resultado…',
    } as T,
    clear: { en: 'Clear search', 'zh-tw': '清除搜尋', es: 'Borrar búsqueda' } as T,
    intents: { en: 'Quick intents', 'zh-tw': '快速意圖', es: 'Intenciones rápidas' } as T,
    results: { en: 'Matching workflows', 'zh-tw': '符合的工作流程', es: 'Flujos coincidentes' } as T,
    noResults: {
      en: 'No workflow matches yet. Try “invoices”, “GitHub”, or “research”.',
      'zh-tw': '目前沒有符合的工作流程，試試「發票」、「GitHub」或「研究」。',
      es: 'Aún no hay coincidencias. Prueba “facturas”, “GitHub” o “investigación”.',
    } as T,
    count: { en: '{n} matches', 'zh-tw': '{n} 個結果', es: '{n} resultados' } as T,
    hintNavigate: { en: 'navigate', 'zh-tw': '選擇', es: 'navegar' } as T,
    hintOpen: { en: 'open', 'zh-tw': '開啟', es: 'abrir' } as T,
    hintClose: { en: 'close', 'zh-tw': '關閉', es: 'cerrar' } as T,
    open: { en: 'Open AI workflow matcher', 'zh-tw': '開啟 AI 工作流程配對', es: 'Abrir buscador de flujos de IA' } as T,
    chips: [
      { label: { en: 'Automate expense books', 'zh-tw': '省下整理帳單時間', es: 'Automatizar facturas' } as T, ids: [2] },
      { label: { en: 'Hunt GitHub repos daily', 'zh-tw': '每天追蹤 GitHub 新專案', es: 'Rastrear repos en GitHub' } as T, ids: [1, 4] },
      { label: { en: 'Turn newsletters to audio', 'zh-tw': '把電子報變語音簡報', es: 'Boletines a audio' } as T, ids: [3] },
      { label: { en: 'Run competitor teardowns', 'zh-tw': '做競品研究', es: 'Analizar competidores' } as T, ids: [6] },
    ],
  },
  gallery: {
    eyebrow: { en: 'The Collection', 'zh-tw': '精選系列', es: 'La colección' } as T,
    title: {
      en: 'Workflows worth running.',
      'zh-tw': '真正值得一用的工作流程。',
      es: 'Flujos que vale la pena usar.',
    } as T,
    subtitle: {
      en: 'Six proven workflows, each tested end to end. Pick one, make it yours, and run it in the AI you already use.',
      'zh-tw': '六套經過完整實測的工作流程。挑一套、調成你的版本，直接在你慣用的 AI 裡執行。',
      es: 'Seis flujos probados de principio a fin. Elige uno, hazlo tuyo y ejecútalo en la IA que ya usas.',
    } as T,
    filterLabel: { en: 'Filter by category', 'zh-tw': '依類別篩選', es: 'Filtrar por categoría' } as T,
    all: { en: 'All', 'zh-tw': '全部', es: 'Todos' } as T,
    cta: { en: 'Run Playbook', 'zh-tw': '一鍵 Run 起來', es: 'Ejecutar flujo' } as T,
  },
  drawer: {
    overview: { en: 'Overview', 'zh-tw': '總覽', es: 'Resumen' } as T,
    toolStack: { en: 'Works with', 'zh-tw': '適用工具', es: 'Funciona con' } as T,
    runtime: { en: 'Run time', 'zh-tw': '執行時間', es: 'Duración' } as T,
    verified: { en: 'Last tested', 'zh-tw': '最近實測', es: 'Última prueba' } as T,
    difficulty: { en: 'Level', 'zh-tw': '難易度', es: 'Nivel' } as T,
    parameters: { en: 'Make it yours', 'zh-tw': '調整成你的版本', es: 'Hazlo tuyo' } as T,
    reset: { en: 'Reset', 'zh-tw': '還原預設', es: 'Restablecer' } as T,
    fromStudio: {
      en: 'Your edits from Live Studio are carried over.',
      'zh-tw': '已帶入你在即時工作室的修改。',
      es: 'Tus cambios del Estudio en vivo se conservaron.',
    } as T,
    generatedPrompt: { en: 'Prompt preview', 'zh-tw': '指令預覽', es: 'Vista previa del prompt' } as T,
    copyPrompt: { en: 'Copy Prompt', 'zh-tw': '複製指令', es: 'Copiar prompt' } as T,
    copied: { en: 'Copied', 'zh-tw': '已複製', es: 'Copiado' } as T,
    openIn: { en: 'Open in', 'zh-tw': '在以下工具開啟', es: 'Abrir en' } as T,
    downloadSkill: { en: 'Download SKILL.md', 'zh-tw': '下載 SKILL.md', es: 'Descargar SKILL.md' } as T,
    skillHint: {
      en: 'Ready for Claude Code and Codex.',
      'zh-tw': '可直接用於 Claude Code 與 Codex。',
      es: 'Listo para Claude Code y Codex.',
    } as T,
    required: { en: 'Required', 'zh-tw': '必填', es: 'Obligatorio' } as T,
    invalidCurrency: { en: 'Use a 3-letter code (e.g. USD)', 'zh-tw': '請輸入三碼幣別（如 TWD）', es: 'Usa un código de 3 letras (p. ej. EUR)' } as T,
    invalidDuration: { en: '1–{max} minutes', 'zh-tw': '請輸入 1–{max} 分鐘', es: 'Entre 1 y {max} minutos' } as T,
    toastInvalid: {
      en: 'Check the highlighted fields before running.',
      'zh-tw': '請先修正標示的欄位再執行。',
      es: 'Revisa los campos marcados antes de ejecutar.',
    } as T,
    toastLong: {
      en: 'Prompt copied. Paste it into',
      'zh-tw': '指令已複製，請直接貼到',
      es: 'Prompt copiado. Pégalo en',
    } as T,
    toastClipboardError: {
      en: 'Couldn’t copy automatically. Please copy the prompt manually.',
      'zh-tw': '無法自動複製，請手動複製指令。',
      es: 'No se pudo copiar. Copia el prompt manualmente.',
    } as T,
    toastMissing: {
      en: 'Fill in every field before running.',
      'zh-tw': '請先填寫所有欄位再執行。',
      es: 'Completa todos los campos antes de ejecutar.',
    } as T,
    toastDownloaded: {
      en: 'SKILL.md downloaded.',
      'zh-tw': 'SKILL.md 已下載。',
      es: 'SKILL.md descargado.',
    } as T,
  },
  aria: {
    close: { en: 'Close', 'zh-tw': '關閉', es: 'Cerrar' } as T,
    home: { en: 'RunPlay home', 'zh-tw': 'RunPlay 首頁', es: 'Inicio de RunPlay' } as T,
    primaryNav: { en: 'Primary', 'zh-tw': '主要導覽', es: 'Principal' } as T,
  },
  docTitle: {
    en: 'RunPlay — AI that actually works for you',
    'zh-tw': 'RunPlay — 讓 AI 真正為你工作',
    es: 'RunPlay — IA que realmente trabaja para ti',
  } as T,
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
          en: 'Every workflow is run end to end on today’s leading AI tools, with the test date shown.',
          'zh-tw': '每套流程都在當今主流 AI 工具上完整跑過一次，並標示實測日期。',
          es: 'Cada flujo se ejecuta de principio a fin en las principales herramientas de IA, con fecha de prueba visible.',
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
          en: 'AI moves fast. We scan GitHub, X, Reddit, Hacker News, and YouTube daily to surface, verify, and refresh every workflow.',
          'zh-tw': 'AI 變化以天計算，我們每日追蹤 GitHub、X、Reddit、HN 與 YouTube 等全球 AI 平台，即時更新並重新實測每套流程。',
          es: 'La IA avanza cada día. Monitoreamos GitHub, X, Reddit, Hacker News y YouTube a diario para verificar y actualizar cada flujo.',
        } as T,
      },
    ] as const,
  },
  footer: {
    tagline: {
      en: 'Curated AI workflows that actually work.',
      'zh-tw': '真正好用的精選 AI 工作流程。',
      es: 'Flujos de IA seleccionados que realmente funcionan.',
    } as T,
    rights: { en: 'All rights reserved.', 'zh-tw': '版權所有。', es: 'Todos los derechos reservados.' } as T,
  },
}
