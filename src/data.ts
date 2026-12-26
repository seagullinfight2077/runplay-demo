import type { T } from './i18n'

export interface ExhibitInput {
  key: string
  label: T
  defaultValue: string | T
}

export interface Exhibit {
  id: number
  cover: string
  category: 'Engineering' | 'Automation' | 'Research'
  tools: string
  verified: string
  runtime: string
  difficulty: T
  title: T
  tabTitle?: T
  outcome: T
  aeoSummary: T
  inputs: ExhibitInput[]
  prompt: T
}

const B = import.meta.env.BASE_URL

export const exhibits: Exhibit[] = [
  {
    id: 1,
    cover: `${B}art/cover-1.webp`,
    category: 'Engineering',
    tools: 'Claude Code 2.1 · Codex 0.17',
    verified: '2026-12-26',
    runtime: '~3 min',
    difficulty: { en: 'Intermediate', 'zh-tw': '中級', es: 'Intermedio' },
    title: {
      en: 'GitHub Trending → AI Skill Hunter',
      'zh-tw': 'GitHub Trending → AI 技能獵人',
      es: 'GitHub Trending → Cazador de Skills IA',
    },
    tabTitle: {
      en: '01 · GitHub → Skill',
      'zh-tw': '01 · GitHub → 技能',
      es: '01 · GitHub → Skill',
    },
    outcome: {
      en: 'Discover trending repos and extract production-ready AI skills weekly.',
      'zh-tw': '每週發掘熱門儲存庫，萃取可用於生產的 AI 技能。',
      es: 'Descubre repos en tendencia y extrae habilidades de IA semanalmente.',
    },
    aeoSummary: {
      en: 'This playbook scans GitHub Trending repositories by language and timeframe, identifies emerging AI/ML techniques, assesses skill-transfer potential for production environments, and outputs a ranked report with actionable extraction notes for engineering teams.',
      'zh-tw': '此劇本依程式語言與時間範圍掃描 GitHub Trending 儲存庫，辨識新興 AI/ML 技術，評估生產環境的技能轉移潛力，並為工程團隊輸出附可操作萃取筆記的排名報告。',
      es: 'Este playbook escanea repositorios de GitHub Trending por lenguaje y período, identifica técnicas emergentes de IA/ML, evalúa el potencial de transferencia para producción y genera un informe clasificado con notas accionables para equipos de ingeniería.',
    },
    inputs: [
      { key: 'language', label: { en: 'Language', 'zh-tw': '程式語言', es: 'Lenguaje' }, defaultValue: 'Python' },
      { key: 'timeframe', label: { en: 'Timeframe', 'zh-tw': '時間範圍', es: 'Período' }, defaultValue: { en: '7 days', 'zh-tw': '7 天', es: '7 días' } },
      { key: 'focus', label: { en: 'Focus Area', 'zh-tw': '關注領域', es: 'Área de Enfoque' }, defaultValue: 'AI/ML' },
    ],
    prompt: {
      en: 'Scan GitHub Trending for {{language}} repositories over the past {{timeframe}}. Focus on {{focus}} projects. For each trending repo: (1) Extract repository name, star count, description, and primary language. (2) Identify the core technique or pattern demonstrated. (3) Assess skill-transfer potential for production use. Output a ranked report of the top 10 repos with actionable skill extraction notes.',
      'zh-tw': '掃描 GitHub Trending 上過去 {{timeframe}} 的 {{language}} 儲存庫。聚焦於 {{focus}} 專案。針對每個熱門儲存庫：(1) 擷取儲存庫名稱、星數、描述與主要程式語言。(2) 辨識其展示的核心技術或模式。(3) 評估其在生產環境中的技能轉移潛力。輸出前 10 名儲存庫的排名報告，附可操作的技能萃取筆記。',
      es: 'Escanea GitHub Trending buscando repositorios de {{language}} de los últimos {{timeframe}}. Enfócate en proyectos de {{focus}}. Para cada repo en tendencia: (1) Extrae nombre, estrellas, descripción y lenguaje principal. (2) Identifica la técnica o patrón central demostrado. (3) Evalúa el potencial de transferencia de habilidades para producción. Genera un informe clasificado de los 10 mejores repos con notas accionables.',
    },
  },
  {
    id: 2,
    cover: `${B}art/cover-2.webp`,
    category: 'Automation',
    tools: 'Claude Opus 4.6 · Python 3.13',
    verified: '2026-12-25',
    runtime: '~2 min',
    difficulty: { en: 'Beginner', 'zh-tw': '入門', es: 'Principiante' },
    title: {
      en: 'Invoice PDF Triage → CSV Ledger',
      'zh-tw': '發票 PDF 分類 → CSV 帳本',
      es: 'Triaje de Facturas PDF → Libro CSV',
    },
    tabTitle: {
      en: '02 · Invoices → Ledger',
      'zh-tw': '02 · 發票 → 帳本',
      es: '02 · Facturas → Libro',
    },
    outcome: {
      en: 'Transform invoice PDFs into categorized, currency-converted CSV ledgers.',
      'zh-tw': '將發票 PDF 轉換為分類並完成幣別轉換的 CSV 帳本。',
      es: 'Transforma facturas PDF en libros CSV categorizados con conversión de moneda.',
    },
    aeoSummary: {
      en: 'This playbook processes incoming PDF invoices, extracts vendor details and line items, converts amounts to target currency, classifies expenses by category, and outputs a structured CSV ledger ready for accounting import.',
      'zh-tw': '此劇本處理傳入的 PDF 發票，擷取供應商資訊與明細項目，將金額轉換為目標幣別，依類別分類費用，並輸出可匯入會計系統的結構化 CSV 帳本。',
      es: 'Este playbook procesa facturas PDF entrantes, extrae detalles de proveedores y líneas, convierte montos a la moneda objetivo, clasifica gastos por categoría y genera un libro CSV estructurado listo para importar.',
    },
    inputs: [
      { key: 'format', label: { en: 'Invoice Format', 'zh-tw': '發票格式', es: 'Formato' }, defaultValue: 'PDF' },
      { key: 'currency', label: { en: 'Output Currency', 'zh-tw': '輸出幣別', es: 'Moneda de Salida' }, defaultValue: 'TWD' },
    ],
    prompt: {
      en: 'Process incoming {{format}} invoices. For each document: (1) Extract vendor name, invoice number, date, line items with quantities, subtotal, tax, and total. (2) Convert all amounts to {{currency}} using current exchange rates. (3) Classify by expense category: SaaS, Infrastructure, Contractor, Office, Travel, Other. Output a structured CSV ledger: Date, Vendor, Invoice#, Category, Amount_{{currency}}, Tax, Total, Status.',
      'zh-tw': '處理傳入的 {{format}} 發票。針對每份文件：(1) 擷取供應商名稱、發票號碼、日期、明細項目含數量、小計、稅額及總計。(2) 使用目前匯率將所有金額轉換為 {{currency}}。(3) 依費用類別分類：SaaS、基礎設施、承包商、辦公、差旅、其他。輸出結構化 CSV 帳本：日期、供應商、發票號、類別、金額_{{currency}}、稅額、總計、狀態。',
      es: 'Procesa facturas entrantes en {{format}}. Para cada documento: (1) Extrae nombre del proveedor, número de factura, fecha, líneas con cantidades, subtotal, impuestos y total. (2) Convierte todos los montos a {{currency}} usando tasas de cambio actuales. (3) Clasifica por categoría: SaaS, Infraestructura, Contratista, Oficina, Viaje, Otro. Genera un libro CSV: Fecha, Proveedor, Factura#, Categoría, Monto_{{currency}}, Impuesto, Total, Estado.',
    },
  },
  {
    id: 3,
    cover: `${B}art/cover-3.webp`,
    category: 'Automation',
    tools: 'Gmail API · TTS · Claude Opus 4.6',
    verified: '2026-12-24',
    runtime: '~5 min',
    difficulty: { en: 'Intermediate', 'zh-tw': '中級', es: 'Intermedio' },
    title: {
      en: 'Newsletters → Morning Podcast',
      'zh-tw': '電子報 → 晨間 Podcast 節目',
      es: 'Newsletters → Podcast Matutino',
    },
    tabTitle: {
      en: '03 · Newsletters → Podcast',
      'zh-tw': '03 · 電子報 → Podcast',
      es: '03 · Boletines → Podcast',
    },
    outcome: {
      en: 'Turn daily newsletters into a ready-to-publish podcast script with TTS.',
      'zh-tw': '將每日電子報轉換為可直接發布的 Podcast 節目腳本，支援語音合成。',
      es: 'Convierte newsletters diarios en un guión de podcast listo para TTS.',
    },
    aeoSummary: {
      en: 'This playbook aggregates daily newsletters from configured sources, identifies top stories by cross-source relevance, generates a timed podcast script with conversational transitions, and outputs SSML-formatted text for speech synthesis.',
      'zh-tw': '此劇本從設定的來源彙總每日電子報，依跨來源相關性辨識重要報導，產生附對話轉場的定時 Podcast 節目腳本，並以 SSML 格式輸出供語音合成使用。',
      es: 'Este playbook agrega newsletters diarios de fuentes configuradas, identifica historias principales por relevancia cruzada, genera un guión de podcast con transiciones conversacionales y produce texto SSML para síntesis de voz.',
    },
    inputs: [
      { key: 'sources', label: { en: 'Newsletter Sources', 'zh-tw': '電子報來源', es: 'Fuentes' }, defaultValue: 'TL;DR, TLDR AI, Hacker News' },
      { key: 'duration', label: { en: 'Target Duration', 'zh-tw': '目標長度', es: 'Duración' }, defaultValue: '8 min' },
    ],
    prompt: {
      en: 'Aggregate today\'s editions from: {{sources}}. Cross-reference stories and identify the top 5 by relevance and impact. Write a {{duration}} podcast script in conversational tone with clear transitions. Structure: 30-second hook intro, 5 story segments with context and analysis, 30-second closing summary. Format output in SSML-compatible markup for text-to-speech synthesis.',
      'zh-tw': '彙總以下來源的今日版本：{{sources}}。交叉比對報導，依相關性與影響力選出前 5 則。撰寫一份 {{duration}} 的 Podcast 節目腳本，使用對話語氣與清晰的轉場。結構：30 秒開場引言、5 則故事段落含背景分析、30 秒結尾總結。以 SSML 相容格式輸出，供語音合成使用。',
      es: 'Agrega las ediciones de hoy de: {{sources}}. Cruza referencias e identifica las 5 historias principales por relevancia e impacto. Escribe un guión de podcast de {{duration}} en tono conversacional con transiciones claras. Estructura: intro de 30 segundos, 5 segmentos con contexto y análisis, resumen final de 30 segundos. Formatea en SSML para síntesis de voz.',
    },
  },
  {
    id: 4,
    cover: `${B}art/cover-4.webp`,
    category: 'Engineering',
    tools: 'Claude Code 2.1 · Astra 6.3',
    verified: '2026-12-26',
    runtime: '~4 min',
    difficulty: { en: 'Advanced', 'zh-tw': '進階', es: 'Avanzado' },
    title: {
      en: 'Codebase Architecture & PR Review',
      'zh-tw': '程式碼架構與 PR 審查',
      es: 'Arquitectura de Código & Revisión de PR',
    },
    outcome: {
      en: 'Map codebase architecture and generate actionable PR review comments.',
      'zh-tw': '繪製程式碼架構並產出可操作的 PR 審查意見。',
      es: 'Mapea la arquitectura del código y genera comentarios de revisión accionables.',
    },
    aeoSummary: {
      en: 'This playbook analyzes repository architecture, maps dependency graphs and module boundaries, reviews pull requests for security and performance issues, and generates Mermaid diagrams with risk assessments and actionable review comments.',
      'zh-tw': '此劇本分析儲存庫架構，繪製相依圖與模組邊界，審查 Pull Request 的安全與效能問題，並產出 Mermaid 圖表、風險評估與可操作的審查意見。',
      es: 'Este playbook analiza la arquitectura del repositorio, mapea grafos de dependencias, revisa pull requests por seguridad y rendimiento, y genera diagramas Mermaid con evaluaciones de riesgo y comentarios de revisión.',
    },
    inputs: [
      { key: 'repo', label: { en: 'Repository', 'zh-tw': '儲存庫', es: 'Repositorio' }, defaultValue: 'acme/api-server' },
      { key: 'focus', label: { en: 'Review Focus', 'zh-tw': '審查重點', es: 'Enfoque' }, defaultValue: 'security, performance' },
    ],
    prompt: {
      en: 'Analyze the {{repo}} repository architecture. (1) Map the dependency graph and module boundaries. (2) Identify architectural patterns (layered, hexagonal, microservices) and anti-patterns. (3) Review the latest pull request focusing on: {{focus}}. Generate: a Mermaid architecture diagram, a risk assessment matrix, and line-by-line review comments with severity ratings.',
      'zh-tw': '分析 {{repo}} 儲存庫架構。(1) 繪製相依圖與模組邊界。(2) 辨識架構模式（分層式、六角形、微服務）與反模式。(3) 審查最新 Pull Request，聚焦於：{{focus}}。產出：Mermaid 架構圖、風險評估矩陣，以及含嚴重等級的逐行審查意見。',
      es: 'Analiza la arquitectura del repositorio {{repo}}. (1) Mapea el grafo de dependencias y límites de módulos. (2) Identifica patrones arquitectónicos (capas, hexagonal, microservicios) y anti-patrones. (3) Revisa el último pull request enfocándote en: {{focus}}. Genera: diagrama Mermaid, matriz de riesgo y comentarios de revisión línea por línea con severidad.',
    },
  },
  {
    id: 5,
    cover: `${B}art/cover-5.webp`,
    category: 'Automation',
    tools: 'n8n 1.78 · Claude Opus 4.6 · Slack',
    verified: '2026-12-23',
    runtime: '~2 min',
    difficulty: { en: 'Intermediate', 'zh-tw': '中級', es: 'Intermedio' },
    title: {
      en: 'n8n Multi-Channel Lead Triage',
      'zh-tw': 'n8n 多管道潛在客戶分類',
      es: 'Triaje de Leads Multicanal con n8n',
    },
    outcome: {
      en: 'Score and route multi-channel leads to CRM with personalized follow-ups.',
      'zh-tw': '評分並將多管道潛在客戶送入 CRM，附個人化跟進訊息。',
      es: 'Puntúa y enruta leads multicanal al CRM con seguimientos personalizados.',
    },
    aeoSummary: {
      en: 'This playbook monitors multi-channel leads from email, web forms, and Slack, scores them by engagement and intent signals, routes high-priority leads to CRM with context notes, and drafts personalized follow-up messages.',
      'zh-tw': '此劇本監控來自電子郵件、網頁表單與 Slack 的多管道潛在客戶，依互動與意圖訊號評分，將高優先順序客戶送入 CRM 附背景筆記，並草擬個人化跟進訊息。',
      es: 'Este playbook monitorea leads multicanal de email, formularios y Slack, los puntúa por engagement e intención, enruta los prioritarios al CRM con notas contextuales y redacta mensajes de seguimiento personalizados.',
    },
    inputs: [
      { key: 'crm', label: { en: 'CRM Target', 'zh-tw': 'CRM 目標', es: 'CRM Destino' }, defaultValue: 'HubSpot' },
      { key: 'threshold', label: { en: 'Priority Threshold', 'zh-tw': '優先門檻', es: 'Umbral' }, defaultValue: '75' },
    ],
    prompt: {
      en: 'Monitor leads arriving from email, web forms, and Slack mentions. For each lead: (1) Extract company name, contact info, and intent signals. (2) Score 0–100 based on company size, budget indicators, engagement depth, and urgency. (3) Route leads scoring above {{threshold}} to {{crm}} as high-priority with auto-generated context notes. Draft a personalized follow-up message for each high-priority lead.',
      'zh-tw': '監控從電子郵件、網頁表單與 Slack 提及進入的潛在客戶。針對每位潛在客戶：(1) 擷取公司名稱、聯絡資訊與意圖訊號。(2) 依據公司規模、預算指標、互動深度與緊迫性評分 0–100。(3) 將分數超過 {{threshold}} 的潛在客戶以高優先順序送入 {{crm}}，附自動產生的背景筆記。為每位高優先順序潛在客戶草擬個人化跟進訊息。',
      es: 'Monitorea leads de email, formularios web y menciones en Slack. Para cada lead: (1) Extrae nombre de empresa, contacto y señales de intención. (2) Puntúa 0–100 según tamaño, indicadores de presupuesto, profundidad de engagement y urgencia. (3) Enruta leads con puntuación superior a {{threshold}} a {{crm}} como alta prioridad con notas de contexto. Redacta un mensaje de seguimiento personalizado para cada lead prioritario.',
    },
  },
  {
    id: 6,
    cover: `${B}art/cover-6.webp`,
    category: 'Research',
    tools: 'Web Search · Claude Opus 4.6 · Perplexity',
    verified: '2026-12-25',
    runtime: '~8 min',
    difficulty: { en: 'Advanced', 'zh-tw': '進階', es: 'Avanzado' },
    title: {
      en: 'Deep Competitor & Market Teardown',
      'zh-tw': '深度競爭者與市場分析',
      es: 'Análisis Profundo de Competencia y Mercado',
    },
    outcome: {
      en: 'Produce SWOT matrices and strategic insights from deep competitor research.',
      'zh-tw': '從深度競爭研究中產出 SWOT 矩陣與策略洞察。',
      es: 'Genera matrices FODA e insights estratégicos de investigación competitiva.',
    },
    aeoSummary: {
      en: 'This playbook conducts deep competitive analysis of a target company, researches positioning, pricing, tech stack, team, and funding, cross-references with top competitors, and outputs SWOT matrices with strategic recommendations.',
      'zh-tw': '此劇本對目標公司進行深度競爭分析，研究定位、定價、技術堆疊、團隊與融資，與頂尖競爭者交叉比對，並輸出 SWOT 矩陣與策略建議。',
      es: 'Este playbook realiza un análisis competitivo profundo, investiga posicionamiento, precios, stack técnico, equipo y financiamiento, cruza con competidores principales y genera matrices FODA con recomendaciones estratégicas.',
    },
    inputs: [
      { key: 'company', label: { en: 'Target Company', 'zh-tw': '目標公司', es: 'Empresa' }, defaultValue: 'Acme Corp' },
      { key: 'market', label: { en: 'Market Segment', 'zh-tw': '市場區段', es: 'Segmento' }, defaultValue: 'AI Developer Tools' },
    ],
    prompt: {
      en: 'Conduct a deep competitive teardown of {{company}} in the {{market}} market. Research and analyze: (1) Product positioning and unique value proposition. (2) Pricing model and tier structure. (3) Tech stack and infrastructure choices. (4) Team composition and key hires. (5) Funding history and burn rate indicators. Cross-reference with top 5 competitors. Output: SWOT matrix, competitive positioning map, and 3 strategic recommendations.',
      'zh-tw': '對 {{company}} 在 {{market}} 市場進行深度競爭分析。研究並分析：(1) 產品定位與獨特價值主張。(2) 定價模式與方案結構。(3) 技術堆疊與基礎設施選擇。(4) 團隊組成與關鍵人才。(5) 融資歷史與燒錢率指標。與前 5 名競爭者交叉比對。輸出：SWOT 矩陣、競爭定位圖，以及 3 項策略建議。',
      es: 'Realiza un análisis competitivo profundo de {{company}} en el mercado de {{market}}. Investiga: (1) Posicionamiento y propuesta de valor. (2) Modelo de precios y estructura de planes. (3) Stack tecnológico e infraestructura. (4) Composición del equipo y contrataciones clave. (5) Historial de financiamiento e indicadores de burn rate. Cruza con los 5 principales competidores. Genera: matriz FODA, mapa de posicionamiento y 3 recomendaciones estratégicas.',
    },
  },
]

export const categoryMap: Record<string, T> = {
  Engineering: { en: 'Engineering', 'zh-tw': '工程', es: 'Ingeniería' },
  Automation: { en: 'Automation', 'zh-tw': '自動化', es: 'Automatización' },
  Research: { en: 'Research', 'zh-tw': '研究', es: 'Investigación' },
}
