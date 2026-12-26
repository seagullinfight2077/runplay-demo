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
  },
  hero: {
    eyebrow: { en: 'Curated AI Workflows', 'zh-tw': '精選 AI 工作流程', es: 'Flujos de IA seleccionados' } as T,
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
    ctaSecondary: { en: 'Try Live Remix', 'zh-tw': '立即體驗', es: 'Probar Remix' } as T,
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
    cta: { en: 'Customize & Run', 'zh-tw': '自訂並執行', es: 'Personalizar y ejecutar' } as T,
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
        label: { en: 'Updated Weekly', 'zh-tw': '每週更新', es: 'Actualizado cada semana' } as T,
        desc: {
          en: 'AI moves fast. We retest and refine the collection every week so it keeps working.',
          'zh-tw': 'AI 變化飛快，我們每週重新測試與優化，確保每套流程持續好用。',
          es: 'La IA avanza rápido. Volvemos a probar y pulir la colección cada semana.',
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
