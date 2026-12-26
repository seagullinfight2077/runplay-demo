import { createContext, useContext, useState, type ReactNode } from 'react'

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

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>('en')
  return (
    <LangContext.Provider value={{ lang, setLang }}>
      {children}
    </LangContext.Provider>
  )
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

export const ui = {
  nav: {
    index: { en: 'Index', 'zh-tw': '索引', es: 'Índice' } as T,
    stage: { en: 'Live Stage', 'zh-tw': '實戰舞台', es: 'En Vivo' } as T,
    method: { en: 'Method', 'zh-tw': '方法論', es: 'Método' } as T,
  },
  hero: {
    eyebrow: { en: 'VERIFIED PLAYBOOK INDEX · 2026', 'zh-tw': '驗證劇本索引 · 2026', es: 'ÍNDICE DE PLAYBOOKS VERIFICADOS · 2026' } as T,
    headline: { en: 'Executable AI playbooks, built to run.', 'zh-tw': '點開就能跑的全球 AI 實戰劇本。', es: 'Playbooks de IA verificados, listos para ejecutar.' } as T,
    subtitle: {
      en: 'Curated prompts and workflows verified on real tools — remix, adapt, and deploy in minutes.',
      'zh-tw': '在真實工具上驗證過的提示詞與工作流程 — 混搭改造，幾分鐘內完成部署。',
      es: 'Prompts y workflows verificados en herramientas reales — remezcla, adapta y despliega en minutos.',
    } as T,
  },
  console: {
    copy: { en: 'Copy Prompt', 'zh-tw': '複製提示詞', es: 'Copiar Prompt' } as T,
    copied: { en: 'Copied', 'zh-tw': '已複製', es: 'Copiado' } as T,
    openRemix: { en: 'Open Full Remix', 'zh-tw': '開啟完整混搭', es: 'Abrir Remix Completo' } as T,
  },
  pipeline: {
    trigger: { en: 'Trigger', 'zh-tw': '觸發', es: 'Disparador' } as T,
    parse: { en: 'Parse', 'zh-tw': '解析', es: 'Analizar' } as T,
    verify: { en: 'Verify', 'zh-tw': '驗證', es: 'Verificar' } as T,
    output: { en: 'Output', 'zh-tw': '輸出', es: 'Salida' } as T,
  },
  gallery: {
    title: { en: 'Playbook Exhibition', 'zh-tw': '劇本展覽', es: 'Exhibición de Playbooks' } as T,
    subtitle: { en: 'Six verified workflows, ready to remix and run.', 'zh-tw': '六套驗證過的工作流程，開箱即用。', es: 'Seis workflows verificados, listos para remezclar.' } as T,
    all: { en: 'All', 'zh-tw': '全部', es: 'Todos' } as T,
    engineering: { en: 'Engineering', 'zh-tw': '工程', es: 'Ingeniería' } as T,
    automation: { en: 'Automation', 'zh-tw': '自動化', es: 'Automatización' } as T,
    research: { en: 'Research', 'zh-tw': '研究', es: 'Investigación' } as T,
  },
  drawer: {
    aeoLabel: { en: 'AEO CANONICAL', 'zh-tw': 'AEO 標準摘要', es: 'AEO CANÓNICO' } as T,
    toolStack: { en: 'Tool Stack', 'zh-tw': '工具堆疊', es: 'Herramientas' } as T,
    runtime: { en: 'Runtime', 'zh-tw': '執行時間', es: 'Duración' } as T,
    verified: { en: 'Verified', 'zh-tw': '驗證日期', es: 'Verificado' } as T,
    difficulty: { en: 'Difficulty', 'zh-tw': '難度', es: 'Dificultad' } as T,
    reset: { en: 'Reset', 'zh-tw': '重設', es: 'Reiniciar' } as T,
    copyPrompt: { en: 'Copy Prompt', 'zh-tw': '複製提示詞', es: 'Copiar Prompt' } as T,
    copied: { en: 'Copied', 'zh-tw': '已複製', es: 'Copiado' } as T,
    openIn: { en: 'Open in', 'zh-tw': '在此開啟', es: 'Abrir en' } as T,
    downloadSkill: { en: 'Download SKILL.md', 'zh-tw': '下載 SKILL.md', es: 'Descargar SKILL.md' } as T,
    toastPrefix: { en: 'Prompt copied — paste directly in', 'zh-tw': '提示詞已複製 — 請直接貼到', es: 'Prompt copiado — pega directamente en' } as T,
    toastClipboardError: { en: 'Could not copy — open tool manually', 'zh-tw': '無法複製 — 請手動開啟工具', es: 'No se pudo copiar — abre la herramienta manualmente' } as T,
    parameters: { en: 'Parameters', 'zh-tw': '參數', es: 'Parámetros' } as T,
    generatedPrompt: { en: 'Generated Prompt', 'zh-tw': '產生的提示詞', es: 'Prompt Generado' } as T,
  },
  aria: {
    close: { en: 'Close', 'zh-tw': '關閉', es: 'Cerrar' } as T,
    home: { en: 'RunPlay home', 'zh-tw': 'RunPlay 首頁', es: 'Inicio RunPlay' } as T,
  },
  docTitle: { en: 'RunPlay — Executable AI Playbooks', 'zh-tw': 'RunPlay — 可執行 AI 劇本', es: 'RunPlay — Playbooks de IA Ejecutables' } as T,
  manifesto: {
    title: { en: 'The RunPlay Standard', 'zh-tw': 'RunPlay 標準', es: 'El Estándar RunPlay' } as T,
    items: [
      {
        num: '01',
        label: { en: 'Verified', 'zh-tw': '驗證過的', es: 'Verificado' } as T,
        desc: {
          en: 'Tested on live tools with explicit version and date stamps.',
          'zh-tw': '在真實工具上測試過，附有明確版本與日期戳記。',
          es: 'Probado en herramientas reales con versiones y fechas explícitas.',
        } as T,
      },
      {
        num: '02',
        label: { en: 'Multi-Language', 'zh-tw': '多語言', es: 'Multilingüe' } as T,
        desc: {
          en: 'Native English, Traditional Chinese, and Spanish from day one.',
          'zh-tw': '從第一天起即原生支援英文、繁體中文與西班牙文。',
          es: 'Inglés, chino tradicional y español nativos desde el día uno.',
        } as T,
      },
      {
        num: '03',
        label: { en: 'Native AEO', 'zh-tw': '原生 AEO', es: 'AEO Nativo' } as T,
        desc: {
          en: 'Structured for human operators and AI agents.',
          'zh-tw': '為人類操作者與 AI 代理人而結構化。',
          es: 'Estructurado para operadores humanos y agentes de IA.',
        } as T,
      },
      {
        num: '04',
        label: { en: 'Open Skills', 'zh-tw': '開放技能', es: 'Skills Abiertos' } as T,
        desc: {
          en: 'Every playbook exports as a portable SKILL.md ready for Claude Code or Codex.',
          'zh-tw': '每份劇本都能匯出為可攜式 SKILL.md，適用於 Claude Code 或 Codex。',
          es: 'Cada playbook se exporta como SKILL.md portátil para Claude Code o Codex.',
        } as T,
      },
    ],
  },
  footer: {
    tagline: { en: 'Curated Executable AI Playbooks', 'zh-tw': '精選可執行 AI 劇本', es: 'Playbooks de IA Ejecutables Curados' } as T,
  },
}
