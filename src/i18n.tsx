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
    window.history.replaceState(window.history.state, '', url)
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
    studio: { en: 'Studio', 'zh-tw': '工作室', es: 'Estudio' } as T,
    featured: { en: 'Featured', 'zh-tw': '精選', es: 'Destacados' } as T,
    signals: { en: 'Index', 'zh-tw': '索引', es: 'Índice' } as T,
    manifesto: { en: 'Standard', 'zh-tw': '標準', es: 'Estándar' } as T,
    updates: { en: 'Updates', 'zh-tw': '模型更新', es: 'Novedades' } as T,
    articles: { en: 'Articles', 'zh-tw': '實戰文章', es: 'Artículos' } as T,
    skills: { en: 'Skills', 'zh-tw': '熱門技能', es: 'Skills' } as T,
    mcp: { en: 'MCP', 'zh-tw': 'MCP', es: 'MCP' } as T,
    language: { en: 'Language', 'zh-tw': '語言', es: 'Idioma' } as T,
    mobileJump: { en: 'Jump to section', 'zh-tw': '快速跳轉', es: 'Ir a sección' } as T,
  },
  hero: {
    telemetry: {
      en: '{n} signals · {s} platforms',
      'zh-tw': '{n} 筆即時訊號 · {s} 個平台',
      es: '{n} señales · {s} plataformas',
    } as T,
    snapshot: { en: 'Updated {d}', 'zh-tw': '更新於 {d}', es: 'Actualizado {d}' } as T,
    headline: {
      en: 'The global AI pulse, ready to Run.',
      'zh-tw': '全球 AI 脈搏，一鍵 Run 起來。',
      es: 'El pulso global de la IA, listo para Run.',
    } as T,
    headlinePrefix: {
      en: 'The global AI pulse,',
      'zh-tw': '全球 AI 脈搏，',
      es: 'El pulso global de la IA,',
    } as T,
    headlinePhrases: [
      { en: 'ready to Run.', 'zh-tw': '一鍵 Run 起來。', es: 'listo para Run.' },
      { en: 'fresh from GitHub.', 'zh-tw': 'GitHub 即時直送。', es: 'desde GitHub.' },
      { en: 'trending on Hugging Face.', 'zh-tw': 'Hugging Face 熱門精選。', es: 'en Hugging Face.' },
      { en: 'remixed in seconds.', 'zh-tw': '幾秒完成混搭。', es: 'en segundos.' },
    ] as T[],
    subheadline: {
      en: 'Real AI workflows from five live sources, daily — remix and run them in seconds.',
      'zh-tw': '每日彙整五大來源的真實 AI 工作流程，幾秒內混搭並 Run 起來。',
      es: 'Flujos de IA reales de cinco fuentes, a diario: mézclalos y ejecútalos al instante.',
    } as T,
    ctaPrimary: { en: 'Run Live', 'zh-tw': '立即 Run 起來', es: 'Run en vivo' } as T,
    ctaSecondary: { en: 'Play Demo', 'zh-tw': '搶先 Play 看看', es: 'Play Demo' } as T,
    runPlaybook: { en: 'Run Playbook →', 'zh-tw': '一鍵 Run 起來 →', es: 'Run Playbook →' } as T,
    openOriginal: { en: 'Original', 'zh-tw': '原始來源', es: 'Original' } as T,
    legendLabel: { en: 'Live platforms', 'zh-tw': '即時平台', es: 'Plataformas en vivo' } as T,
    posterAltDay: {
      en: 'RunPlay editorial poster, Day edition: giant RUN / PLAY letters on white, cut away to reveal a cosmic singularity — a black hole ringed by swirling blue and golden light — with a flowing brushed black-titanium ribbon sculpture in front. Discover · Remix · Automate · Run.',
      'zh-tw': 'RunPlay 主視覺海報（日間版）：白底上的巨大 RUN / PLAY 字母，字體鏤空透出宇宙奇點——被藍金色漩渦光流環繞的黑洞，前方是一座流線型的黑色拉絲鈦金屬緞帶雕塑。探索 · 混搭 · 自動化 · Run。',
      es: 'Póster editorial de RunPlay, edición Día: letras gigantes RUN / PLAY sobre blanco que dejan ver una singularidad cósmica —un agujero negro rodeado de remolinos de luz azul y dorada— con una escultura fluida de cinta de titanio negro cepillado al frente. Descubre · Remezcla · Automatiza · Run.',
    } as T,
    posterAltNight: {
      en: 'RunPlay editorial poster, Night edition: giant RUN / PLAY letters on black, cut away to reveal a black hole with a glowing golden accretion disk, with a flowing white stone ribbon sculpture in front. Discover · Remix · Automate · Run.',
      'zh-tw': 'RunPlay 主視覺海報（夜間版）：黑底上的巨大 RUN / PLAY 字母，字體鏤空透出帶有金色發光吸積盤的黑洞，前方是一座流線型的白色石材緞帶雕塑。探索 · 混搭 · 自動化 · Run。',
      es: 'Póster editorial de RunPlay, edición Noche: letras gigantes RUN / PLAY sobre negro que dejan ver un agujero negro con un disco de acreción dorado y luminoso, con una escultura fluida de cinta de piedra blanca al frente. Descubre · Remezcla · Automatiza · Run.',
    } as T,
  },
  theme: {
    toDark: { en: 'Switch to Night mode', 'zh-tw': '切換為夜間模式', es: 'Cambiar al modo noche' } as T,
    toLight: { en: 'Switch to Day mode', 'zh-tw': '切換為日間模式', es: 'Cambiar al modo día' } as T,
    day: { en: 'Day', 'zh-tw': '日間', es: 'Día' } as T,
    night: { en: 'Night', 'zh-tw': '夜間', es: 'Noche' } as T,
  },
  stage: {
    label: { en: 'RunPlay flagship stage', 'zh-tw': 'RunPlay 旗艦舞台', es: 'Escenario insignia de RunPlay' } as T,
    modeLabel: { en: 'Stage mode', 'zh-tw': '舞台模式', es: 'Modo del escenario' } as T,
    tabStudio: { en: 'Live Studio', 'zh-tw': '即時工作室', es: 'Estudio en vivo' } as T,
    tabRadar: { en: 'Global Pulse Radar', 'zh-tw': '全球脈搏雷達', es: 'Pulso Global' } as T,
    liveFrom: { en: 'Live from {s} platforms', 'zh-tw': '來自 {s} 個平台的即時資料', es: 'En vivo desde {s} plataformas' } as T,
  },
  studio: {
    choose: { en: 'Choose a real playbook', 'zh-tw': '選擇真實工作流程', es: 'Elige un playbook real' } as T,
    customize: { en: 'Make it yours', 'zh-tw': '調整成你的版本', es: 'Hazlo tuyo' } as T,
    customizeHint: {
      en: 'Edit any field — the compiled prompt updates instantly.',
      'zh-tw': '修改任一欄位，編譯後的指令即時更新。',
      es: 'Edita cualquier campo: el prompt compilado se actualiza al instante.',
    } as T,
    required: { en: 'Required', 'zh-tw': '必填', es: 'Obligatorio' } as T,
    toastMissing: {
      en: 'Fill in every field before running.',
      'zh-tw': '請先填寫所有欄位再執行。',
      es: 'Completa todos los campos antes de ejecutar.',
    } as T,
    viewLabel: { en: 'Console view', 'zh-tw': '主控台檢視', es: 'Vista de consola' } as T,
    viewPrompt: { en: 'Prompt', 'zh-tw': '指令', es: 'Prompt' } as T,
    viewOutput: { en: 'Preview', 'zh-tw': '預覽', es: 'Vista previa' } as T,
    promptTitle: { en: 'Compiled prompt', 'zh-tw': '編譯後的指令', es: 'Prompt compilado' } as T,
    outputTitle: { en: 'Compiled preview', 'zh-tw': '編譯預覽', es: 'Vista previa compilada' } as T,
    outputEmpty: {
      en: 'Press “Run Live” to compile this playbook into a prompt and SKILL.md preview, right here in your browser.',
      'zh-tw': '按下「立即 Run 起來」，在你的瀏覽器中把這套流程編譯成指令與 SKILL.md 預覽。',
      es: 'Pulsa «Run en vivo» para compilar este playbook en un prompt y un SKILL.md de vista previa, aquí en tu navegador.',
    } as T,
    run: { en: 'Run Live', 'zh-tw': '立即 Run 起來', es: 'Run en vivo' } as T,
    running: { en: 'Compiling…', 'zh-tw': '編譯中…', es: 'Compilando…' } as T,
    runAgain: { en: 'Run Again', 'zh-tw': '再跑一次', es: 'Ejecutar de nuevo' } as T,
    copy: { en: 'Copy Prompt', 'zh-tw': '複製指令', es: 'Copiar prompt' } as T,
    copied: { en: 'Copied', 'zh-tw': '已複製', es: 'Copiado' } as T,
    openRemix: { en: 'Open Full Remix Drawer', 'zh-tw': '開啟完整混搭面板', es: 'Abrir panel de Remix completo' } as T,
    statusReady: { en: 'Ready', 'zh-tw': '待命中', es: 'Listo' } as T,
    statusRunning: { en: 'Compiling', 'zh-tw': '編譯中', es: 'Compilando' } as T,
    statusDone: { en: 'Compiled', 'zh-tw': '已編譯', es: 'Compilado' } as T,
    statusDirty: { en: 'Edited · run again', 'zh-tw': '已修改 · 請重新執行', es: 'Editado · vuelve a ejecutar' } as T,
    dirtyNote: {
      en: 'You edited a field after this preview was compiled. Run again to include your changes.',
      'zh-tw': '此預覽編譯後你又修改了欄位，請重新執行以套用變更。',
      es: 'Editaste un campo después de compilar esta vista previa. Ejecuta de nuevo para incluir tus cambios.',
    } as T,
    compiledIn: { en: '{ms} ms', 'zh-tw': '{ms} 毫秒', es: '{ms} ms' } as T,
    compiledInLong: {
      en: 'Compiled locally in {ms} ms',
      'zh-tw': '本機編譯耗時 {ms} 毫秒',
      es: 'Compilado localmente en {ms} ms',
    } as T,
    previewNote: {
      en: 'Interactive playbook compilation preview · runs entirely in your browser from the {d} snapshot — nothing is executed remotely.',
      'zh-tw': '互動式流程編譯預覽 · 完全在你的瀏覽器中以 {d} 快照執行，不會進行任何遠端運算。',
      es: 'Vista previa interactiva de compilación · se ejecuta en tu navegador a partir de la instantánea del {d}; no se ejecuta nada en remoto.',
    } as T,
    announceRunning: { en: 'Compiling preview.', 'zh-tw': '正在編譯預覽。', es: 'Compilando vista previa.' } as T,
    announceDone: {
      en: 'Preview compiled. Prompt and SKILL.md are ready.',
      'zh-tw': '預覽編譯完成，指令與 SKILL.md 已就緒。',
      es: 'Vista previa compilada. El prompt y el SKILL.md están listos.',
    } as T,
    pipelineLabel: { en: 'Compilation steps', 'zh-tw': '編譯步驟', es: 'Pasos de compilación' } as T,
    step: { en: 'Step', 'zh-tw': '步驟', es: 'Paso' } as T,
    steps: [
      { en: 'Load snapshot metadata', 'zh-tw': '載入快照資料', es: 'Cargar metadatos' },
      { en: 'Bind parameters', 'zh-tw': '綁定參數', es: 'Vincular parámetros' },
      { en: 'Compile prompt & SKILL.md', 'zh-tw': '編譯指令與 SKILL.md', es: 'Compilar prompt y SKILL.md' },
      { en: 'Ready to run', 'zh-tw': '可立即執行', es: 'Listo para ejecutar' },
    ] as T[],
    stepDone: { en: 'done', 'zh-tw': '完成', es: 'hecho' } as T,
    stepActive: { en: 'in progress', 'zh-tw': '進行中', es: 'en curso' } as T,
    stepPending: { en: 'pending', 'zh-tw': '待處理', es: 'pendiente' } as T,
    snapshotDetail: { en: 'snapshot {d}', 'zh-tw': '快照 {d}', es: 'instantánea {d}' } as T,
    varsDetail: { en: '{n} variables bound', 'zh-tw': '已綁定 {n} 個變數', es: '{n} variables vinculadas' } as T,
    readyDetail: { en: 'copy · open · download', 'zh-tw': '複製 · 開啟 · 下載', es: 'copiar · abrir · descargar' } as T,
    empty: {
      en: 'No enriched playbooks are available in this snapshot yet. Check back after the next daily scan.',
      'zh-tw': '此快照中暫無已強化的工作流程，請於下次每日掃描後再回來看看。',
      es: 'Aún no hay playbooks enriquecidos en esta instantánea. Vuelve tras el próximo escaneo diario.',
    } as T,
    deliverable: { en: 'Runnable deliverable', 'zh-tw': '可執行成果', es: 'Entregable ejecutable' } as T,
    signalFacts: { en: 'Signal facts', 'zh-tw': '訊號資訊', es: 'Datos de la señal' } as T,
    published: { en: 'Published', 'zh-tw': '發布', es: 'Publicado' } as T,
    fetched: { en: 'Fetched', 'zh-tw': '擷取', es: 'Captado' } as T,
    heat: { en: 'Heat', 'zh-tw': '熱度', es: 'Calor' } as T,
    progress: { en: 'Compilation progress', 'zh-tw': '編譯進度', es: 'Progreso de compilación' } as T,
  },
  common: {
    heatBadge: { en: 'HEAT', 'zh-tw': '熱度', es: 'CALOR' } as T,
  },
  radar: {
    constellation: {
      en: 'Top {n} live signals constellation',
      'zh-tw': '前 {n} 筆即時訊號星圖',
      es: 'Constelación de las {n} señales principales',
    } as T,
    hint: {
      en: 'Hover, tap, or use arrow keys to inspect a signal.',
      'zh-tw': '滑過、點擊或用方向鍵查看訊號。',
      es: 'Pasa el cursor, toca o usa las flechas para inspeccionar una señal.',
    } as T,
    playTour: { en: 'Play Tour', 'zh-tw': '播放導覽', es: 'Reproducir recorrido' } as T,
    pauseTour: { en: 'Pause Tour', 'zh-tw': '暫停導覽', es: 'Pausar recorrido' } as T,
    rank: { en: 'Rank #{n}', 'zh-tw': '第 {n} 名', es: 'Puesto #{n}' } as T,
  },
  featured: {
    eyebrow: { en: 'Global Top 6', 'zh-tw': '全球精選 Top 6', es: 'Top 6 global' } as T,
    title: {
      en: 'Six signals the world is running.',
      'zh-tw': '全世界正在 Run 的六大訊號。',
      es: 'Seis señales que el mundo está ejecutando.',
    } as T,
    subtitle: {
      en: 'The hottest signal from each of {s} platforms, plus the next global giant — ranked by live heat.',
      'zh-tw': '{s} 個平台各自最熱門的訊號，再加上全球下一個巨頭，依即時熱度排序。',
      es: 'La señal más caliente de cada una de las {s} plataformas, más el siguiente gigante global, ordenadas por calor en vivo.',
    } as T,
    cta: { en: 'Run Playbook →', 'zh-tw': '一鍵 Run 起來 →', es: 'Run Playbook →' } as T,
  },
  region: {
    global: { en: 'Global', 'zh-tw': '全球', es: 'Global' } as T,
    japan: { en: 'Japan', 'zh-tw': '日本', es: 'Japón' } as T,
  } as Record<string, T>,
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
          en: 'AI moves fast. RunPlay tracks 5 live platforms daily — GitHub, Hacker News, Hugging Face, Dev.to, and Zenn — to surface, verify, and refresh every workflow. X and Reddit are next.',
          'zh-tw': 'AI 變化以天計算。RunPlay 目前每日追蹤 5 個即時平台 —— GitHub、Hacker News、Hugging Face、Dev.to 與 Zenn，持續更新並重新驗證每套流程；下一步將擴展至 X 與 Reddit。',
          es: 'La IA avanza cada día. RunPlay sigue a diario 5 plataformas en vivo —GitHub, Hacker News, Hugging Face, Dev.to y Zenn— para descubrir, verificar y actualizar cada flujo. Próximamente: X y Reddit.',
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
      en: 'Search {n} signals, model updates, skills and articles…',
      'zh-tw': '搜尋 {n} 筆訊號、模型更新、技能與文章…',
      es: 'Buscar {n} señales, novedades, skills y artículos…',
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
    kindPlaybook: { en: 'Playbook', 'zh-tw': '配方', es: 'Playbook' } as T,
    kindUpdate: { en: 'Model update', 'zh-tw': '模型更新', es: 'Novedad' } as T,
    kindSkill: { en: 'Skill', 'zh-tw': '技能', es: 'Skill' } as T,
    kindArticle: { en: 'Article', 'zh-tw': '文章', es: 'Artículo' } as T,
  },
  drawer: {
    openOriginal: { en: 'Open Original Source', 'zh-tw': '開啟原始來源', es: 'Abrir fuente original' } as T,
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
    fromStudio: {
      en: 'Your edits from Live Studio are carried over.',
      'zh-tw': '已帶入你在即時工作室的修改。',
      es: 'Tus cambios del Estudio en vivo se conservaron.',
    } as T,
    source: { en: 'Source', 'zh-tw': '來源', es: 'Fuente' } as T,
    heat: { en: 'Heat', 'zh-tw': '熱度', es: 'Calor' } as T,
    published: { en: 'Published', 'zh-tw': '發布日期', es: 'Publicado' } as T,
    author: { en: 'Author', 'zh-tw': '作者', es: 'Autor' } as T,
  },
  /* ── Wave-1 live feed ───────────────────────────────────── */
  wave1: {
    loading: { en: 'Loading the live feed…', 'zh-tw': '正在載入即時資料…', es: 'Cargando el feed en vivo…' } as T,
    unavailable: {
      en: 'The live feed is temporarily unavailable. The rest of RunPlay keeps working.',
      'zh-tw': '即時資料暫時無法載入，RunPlay 其他功能不受影響。',
      es: 'El feed en vivo no está disponible por ahora. El resto de RunPlay sigue funcionando.',
    } as T,
    updated: { en: 'Feed updated {d}', 'zh-tw': '資料更新於 {d}', es: 'Feed actualizado el {d}' } as T,
    copySkill: { en: 'Copy SKILL.md', 'zh-tw': '複製 SKILL.md', es: 'Copiar SKILL.md' } as T,
    copied: { en: 'Copied', 'zh-tw': '已複製', es: 'Copiado' } as T,
    copyFailed: { en: 'Copy failed', 'zh-tw': '複製失敗', es: 'Error al copiar' } as T,
    opensNewTab: { en: '(opens in a new tab)', 'zh-tw': '（於新分頁開啟）', es: '(se abre en una pestaña nueva)' } as T,
    official: { en: 'Official', 'zh-tw': '官方', es: 'Oficial' } as T,
  },
  updates: {
    eyebrow: { en: 'Frontier Model Updates Radar', 'zh-tw': '前沿模型更新即時雷達', es: 'Radar de novedades de modelos de frontera' } as T,
    title: {
      en: 'What the labs shipped, newest first.',
      'zh-tw': '各大實驗室最新發布，依時間排序。',
      es: 'Lo que lanzaron los laboratorios, lo más reciente primero.',
    } as T,
    subtitle: {
      en: '{n} updates pulled from official lab blogs, changelogs and release feeds — every row links to its source.',
      'zh-tw': '{n} 則更新，直接取自各實驗室官方部落格、更新日誌與發布頻道，每一則都附原始連結。',
      es: '{n} novedades tomadas de blogs oficiales, changelogs y canales de lanzamiento — cada fila enlaza a su fuente.',
    } as T,
    filterLabel: { en: 'Filter by lab', 'zh-tw': '依實驗室篩選', es: 'Filtrar por laboratorio' } as T,
    all: { en: 'All', 'zh-tw': '全部', es: 'Todos' } as T,
    openSource: { en: 'Open Source', 'zh-tw': '開源', es: 'Código abierto' } as T,
    openSourceHint: {
      en: 'Open Source groups DeepSeek, Qwen and other open-weight releases.',
      'zh-tw': '「開源」包含 DeepSeek、Qwen 與其他開放權重模型發布。',
      es: '"Código abierto" agrupa DeepSeek, Qwen y otros lanzamientos de pesos abiertos.',
    } as T,
    showAll: { en: 'Show all {n} updates', 'zh-tw': '顯示全部 {n} 則更新', es: 'Mostrar las {n} novedades' } as T,
    collapse: { en: 'Show top {n}', 'zh-tw': '只顯示前 {n} 則', es: 'Mostrar las {n} principales' } as T,
    empty: { en: 'No updates for this lab yet.', 'zh-tw': '此實驗室目前沒有更新。', es: 'Aún no hay novedades de este laboratorio.' } as T,
    listLabel: { en: 'Model updates', 'zh-tw': '模型更新清單', es: 'Novedades de modelos' } as T,
    read: { en: 'Read source', 'zh-tw': '閱讀原文', es: 'Leer fuente' } as T,
  },
  articles: {
    eyebrow: { en: 'Deep-dive cost breakdowns', 'zh-tw': '深度實戰拆解文章', es: 'Análisis de costes en profundidad' } as T,
    title: {
      en: 'Model + toolchain = outcome. With the bill.',
      'zh-tw': '模型 + 工具鏈 = 成果，連帳單一起算清楚。',
      es: 'Modelo + herramientas = resultado. Con la factura.',
    } as T,
    subtitle: {
      en: 'Each recipe separates verified official API prices from our run-cost estimates, and cites every source.',
      'zh-tw': '每篇配方都把「已查證的官方 API 價格」與「估算執行成本」分開標示，並附上所有來源。',
      es: 'Cada receta separa los precios oficiales verificados de la API de nuestras estimaciones de coste, y cita cada fuente.',
    } as T,
    draft: { en: 'Draft', 'zh-tw': '草稿', es: 'Borrador' } as T,
    recipe: { en: 'Recipe', 'zh-tw': '配方', es: 'Receta' } as T,
    officialPricing: { en: 'Verified official API pricing', 'zh-tw': '已查證官方 API 價格', es: 'Precio oficial verificado de la API' } as T,
    apiPricing: { en: 'API pricing · not verified', 'zh-tw': 'API 價格（未查證）', es: 'Precio de la API (sin verificar)' } as T,
    tierLabel: { en: 'Tier', 'zh-tw': '時段', es: 'Tarifa' } as T,
    tier: {
      standard: { en: 'Standard', 'zh-tw': '標準', es: 'Estándar' } as T,
      peak: { en: 'Peak', 'zh-tw': '尖峰', es: 'Hora punta' } as T,
      'off-peak': { en: 'Off-peak', 'zh-tw': '離峰', es: 'Fuera de punta' } as T,
    } as Record<string, T>,
    perMillion: { en: 'per 1M tokens · in / out', 'zh-tw': '每 1M tokens · 輸入 / 輸出', es: 'por 1M de tokens · entrada / salida' } as T,
    input: { en: 'in', 'zh-tw': '輸入', es: 'entrada' } as T,
    output: { en: 'out', 'zh-tw': '輸出', es: 'salida' } as T,
    estimate: { en: 'Estimated run cost', 'zh-tw': '估算單次執行成本', es: 'Coste estimado por ejecución' } as T,
    estimateTag: { en: 'Estimate', 'zh-tw': '估算', es: 'Estimación' } as T,
    perRun: { en: 'per run', 'zh-tw': '每次', es: 'por ejecución' } as T,
    notMeasured: { en: 'Not measured usage', 'zh-tw': '非實測帳單', es: 'No es consumo medido' } as T,
    read: { en: 'Read breakdown', 'zh-tw': '閱讀完整拆解', es: 'Leer análisis' } as T,
    sourcesCount: { en: '{n} sources', 'zh-tw': '{n} 個來源', es: '{n} fuentes' } as T,
    langNote: {
      en: 'Articles are published in English and Traditional Chinese.',
      'zh-tw': '文章提供英文與繁體中文版本。',
      es: 'Los artículos se publican en inglés y chino tradicional; se muestra la versión en inglés.',
    } as T,
  },
  reader: {
    dialogLabel: { en: 'Article reader', 'zh-tw': '文章閱讀器', es: 'Lector de artículos' } as T,
    takeaway: { en: 'Takeaway', 'zh-tw': '重點結論', es: 'Conclusión' } as T,
    scenarios: { en: 'Cost scenarios', 'zh-tw': '成本情境', es: 'Escenarios de coste' } as T,
    scenariosNote: {
      en: 'Estimates from the stated token assumptions × verified official prices.',
      'zh-tw': '依上列 token 假設 × 已查證官方價格估算。',
      es: 'Estimaciones a partir de los supuestos de tokens × precios oficiales verificados.',
    } as T,
    thModel: { en: 'Model', 'zh-tw': '模型', es: 'Modelo' } as T,
    thTokens: { en: 'Tokens in / out', 'zh-tw': 'Tokens 輸入 / 輸出', es: 'Tokens entrada / salida' } as T,
    thRuns: { en: 'Runs', 'zh-tw': '次數', es: 'Ejecuciones' } as T,
    thPerRun: { en: 'Per run', 'zh-tw': '每次', es: 'Por ejecución' } as T,
    thTotal: { en: 'Total', 'zh-tw': '總計', es: 'Total' } as T,
    thFormula: { en: 'Formula', 'zh-tw': '計算式', es: 'Fórmula' } as T,
    thStatus: { en: 'Status', 'zh-tw': '狀態', es: 'Estado' } as T,
    toolPricing: { en: 'Official tool pricing', 'zh-tw': '官方工具價格', es: 'Precio oficial de herramientas' } as T,
    tool: { en: 'Tool', 'zh-tw': '工具', es: 'Herramienta' } as T,
    discount: { en: '{n}% discount', 'zh-tw': '折扣 {n}%', es: '{n}% de descuento' } as T,
    sources: { en: 'Verified sources', 'zh-tw': '已查證來源', es: 'Fuentes verificadas' } as T,
    skill: { en: 'SKILL.md', 'zh-tw': 'SKILL.md', es: 'SKILL.md' } as T,
    skillHint: {
      en: 'Drop into Claude Code or Codex as a reusable skill.',
      'zh-tw': '可直接放進 Claude Code 或 Codex 作為可重複使用的技能。',
      es: 'Úsalo en Claude Code o Codex como skill reutilizable.',
    } as T,
    sourceKind: {
      feed_item: { en: 'Source', 'zh-tw': '來源', es: 'Fuente' } as T,
      official_pricing: { en: 'Official pricing', 'zh-tw': '官方價格', es: 'Precio oficial' } as T,
    } as Record<string, T>,
  },
  skills: {
    tabPlaybooks: { en: 'Playbooks', 'zh-tw': '實戰配方', es: 'Playbooks' } as T,
    tabSkills: { en: 'Trending Skills', 'zh-tw': '熱門技能', es: 'Skills en tendencia' } as T,
    tabLabel: { en: 'Dataset', 'zh-tw': '資料集', es: 'Conjunto de datos' } as T,
    radarTitle: { en: 'Live skills radar', 'zh-tw': '即時技能雷達', es: 'Radar de skills en vivo' } as T,
    subtitle: {
      en: '{n} trending agent, frontend and monetization skills — ranked by engagement velocity (lifetime engagement ÷ age in days).',
      'zh-tw': '{n} 個熱門的代理、前端與變現技能 — 依互動速度排序（累積互動 ÷ 上線天數）。',
      es: '{n} skills en tendencia de agentes, frontend y monetización — ordenadas por velocidad de interacción (interacción total ÷ días de antigüedad).',
    } as T,
    categoryLabel: { en: 'Filter by category', 'zh-tw': '依類別篩選', es: 'Filtrar por categoría' } as T,
    platformLabel: { en: 'Filter by platform', 'zh-tw': '依平台篩選', es: 'Filtrar por plataforma' } as T,
    all: { en: 'All', 'zh-tw': '全部', es: 'Todas' } as T,
    allPlatforms: { en: 'All platforms', 'zh-tw': '所有平台', es: 'Todas las plataformas' } as T,
    velocity: { en: 'Velocity', 'zh-tw': '速度', es: 'Velocidad' } as T,
    perDay: { en: '/day', 'zh-tw': '/日', es: '/día' } as T,
    empty: { en: 'No skills match these filters.', 'zh-tw': '沒有符合篩選條件的技能。', es: 'Ninguna skill coincide con estos filtros.' } as T,
    showAll: { en: 'Show all {n} skills', 'zh-tw': '顯示全部 {n} 個技能', es: 'Mostrar las {n} skills' } as T,
    showTop: { en: 'Show top {n}', 'zh-tw': '只顯示前 {n} 個', es: 'Mostrar las {n} principales' } as T,
    category: {
      agentic: { en: 'Agentic', 'zh-tw': '代理', es: 'Agentes' } as T,
      frontend: { en: 'Frontend', 'zh-tw': '前端', es: 'Frontend' } as T,
      monetization: { en: 'Monetization', 'zh-tw': '變現', es: 'Monetización' } as T,
    } as Record<string, T>,
    metric: {
      stars: { en: 'stars', 'zh-tw': '星', es: 'estrellas' } as T,
      forks: { en: 'forks', 'zh-tw': 'forks', es: 'forks' } as T,
      points: { en: 'pts', 'zh-tw': '分', es: 'pts' } as T,
      comments: { en: 'comments', 'zh-tw': '留言', es: 'comentarios' } as T,
      likes: { en: 'likes', 'zh-tw': '讚', es: 'me gusta' } as T,
      downloads: { en: 'downloads', 'zh-tw': '下載', es: 'descargas' } as T,
      reactions: { en: 'reactions', 'zh-tw': '回應', es: 'reacciones' } as T,
    } as Record<string, T>,
  },
  mcp: {
    eyebrow: { en: 'RunPlay Remote MCP', 'zh-tw': 'RunPlay 遠端 MCP', es: 'RunPlay Remote MCP' } as T,
    title: {
      en: 'The whole index, inside your agent.',
      'zh-tw': '整個索引，直接接進你的 AI 代理。',
      es: 'Todo el índice, dentro de tu agente.',
    } as T,
    subtitle: {
      en: 'A preview of the Wave 2 Pro endpoint: query {n} indexed recipes, model updates and skills from any MCP client.',
      'zh-tw': 'Wave 2 Pro 端點預覽：從任何 MCP 用戶端查詢已收錄的 {n} 筆配方、模型更新與技能。',
      es: 'Vista previa del endpoint Pro de Wave 2: consulta {n} recetas, novedades de modelos y skills indexadas desde cualquier cliente MCP.',
    } as T,
    status: {
      en: 'Cloudflare D1 + Remote MCP · Wave 2 Pro — Coming Soon',
      'zh-tw': 'Cloudflare D1 + Remote MCP · Wave 2 Pro — 即將推出',
      es: 'Cloudflare D1 + Remote MCP · Wave 2 Pro — Próximamente',
    } as T,
    indexed: { en: 'indexed entries', 'zh-tw': '筆已收錄資料', es: 'entradas indexadas' } as T,
    sources: { en: 'live sources', 'zh-tw': '個即時來源', es: 'fuentes en vivo' } as T,
    endpointLabel: { en: 'Upcoming Pro endpoint', 'zh-tw': '即將推出的 Pro 端點', es: 'Próximo endpoint Pro' } as T,
    notLive: { en: 'Not live yet', 'zh-tw': '尚未上線', es: 'Aún no disponible' } as T,
    configLabel: { en: 'Sample MCP client config', 'zh-tw': 'MCP 用戶端設定範例', es: 'Configuración de ejemplo del cliente MCP' } as T,
    copyConfig: { en: 'Copy config', 'zh-tw': '複製設定', es: 'Copiar configuración' } as T,
    configNote: {
      en: 'Preview only — this endpoint does not accept connections yet.',
      'zh-tw': '僅供預覽 — 此端點目前尚未開放連線。',
      es: 'Solo vista previa — este endpoint aún no acepta conexiones.',
    } as T,
    feature1: { en: 'Search recipes, updates and skills', 'zh-tw': '搜尋配方、模型更新與技能', es: 'Busca recetas, novedades y skills' } as T,
    feature2: { en: 'Fetch SKILL.md by id', 'zh-tw': '依 ID 取得 SKILL.md', es: 'Obtén el SKILL.md por id' } as T,
    feature3: { en: 'Verified links + official pricing', 'zh-tw': '已驗證連結與官方價格', es: 'Enlaces verificados + precios oficiales' } as T,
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
