import type { T } from './i18n'

export interface ExhibitInput {
  key: string
  label: T
  defaultValue: string | T
}

export type Category = 'Build' | 'Productivity' | 'Research'

export interface Exhibit {
  id: number
  cover: string
  category: Category
  tools: string
  verified: string
  runtime: T
  timeSaved: T
  difficulty: T
  title: T
  tabTitle: T
  summary: T
  overview: T
  steps: [T, T, T, T]
  inputs: ExhibitInput[]
  prompt: T
}

const B = import.meta.env.BASE_URL

export const exhibits: Exhibit[] = [
  {
    id: 1,
    cover: `${B}art/cover-1.webp`,
    category: 'Build',
    tools: 'Claude Code · Codex · GitHub',
    verified: '2026-12-26',
    runtime: { en: '~3 min', 'zh-tw': '約 3 分鐘', es: '~3 min' },
    timeSaved: { en: 'Saves 4 hrs a week', 'zh-tw': '每週省下 4 小時', es: 'Ahorra 4 h a la semana' },
    difficulty: { en: 'Intermediate', 'zh-tw': '中階', es: 'Intermedio' },
    title: {
      en: 'Daily AI Discovery → Ready-to-Use Skill',
      'zh-tw': '每日開源尋寶：自動整理成即用 AI 技能',
      es: 'Descubrimiento diario de IA → Skill listo para usar',
    },
    tabTitle: { en: 'Daily Discovery', 'zh-tw': '每日開源尋寶', es: 'Novedades' },
    summary: {
      en: 'Find the most promising new open-source AI projects every day and turn the best idea into a skill you can use right away.',
      'zh-tw': '每天找出最值得關注的開源 AI 新專案，把最好的點子直接整理成馬上能用的技能。',
      es: 'Encuentra cada día los proyectos de IA de código abierto más prometedores y convierte la mejor idea en un skill listo para usar.',
    },
    overview: {
      en: 'This workflow scans trending open-source repositories for your chosen language and time window, filters for genuinely useful AI techniques, ranks them by real-world value, and packages the top pick as a reusable SKILL.md with setup notes and a worked example.',
      'zh-tw': '這套流程會依你指定的程式語言與時間範圍掃描熱門開源專案，篩出真正實用的 AI 技術，依實際價值排序，並把第一名整理成可重複使用的 SKILL.md，附上安裝說明與實際範例。',
      es: 'Este flujo analiza los repositorios de código abierto en tendencia para el lenguaje y el periodo que elijas, filtra las técnicas de IA realmente útiles, las ordena por valor práctico y empaqueta la mejor como un SKILL.md reutilizable con notas de instalación y un ejemplo.',
    },
    steps: [
      { en: 'Scan trends', 'zh-tw': '掃描熱門', es: 'Explorar' },
      { en: 'Filter gems', 'zh-tw': '篩選亮點', es: 'Filtrar' },
      { en: 'Rank value', 'zh-tw': '評估價值', es: 'Evaluar' },
      { en: 'Package skill', 'zh-tw': '打包技能', es: 'Empaquetar' },
    ],
    inputs: [
      { key: 'language', label: { en: 'Programming language', 'zh-tw': '程式語言', es: 'Lenguaje' }, defaultValue: 'Python' },
      { key: 'timeframe', label: { en: 'Time window', 'zh-tw': '時間範圍', es: 'Periodo' }, defaultValue: { en: 'last 24 hours', 'zh-tw': '過去 24 小時', es: 'últimas 24 horas' } },
      { key: 'focus', label: { en: 'Topic to focus on', 'zh-tw': '關注主題', es: 'Tema de interés' }, defaultValue: { en: 'AI agents', 'zh-tw': 'AI 代理', es: 'agentes de IA' } },
    ],
    prompt: {
      en: 'You are my AI research scout. Review the trending {{language}} repositories on GitHub from the {{timeframe}}, focusing on {{focus}}.\n\n1. Shortlist the 10 most promising projects. For each, give the name, link, star growth, and a one-sentence plain-language summary.\n2. Remove anything that is a thin wrapper, abandoned, or lacks a clear license.\n3. Rank the remaining projects by practical value for a small, ambitious team, and explain the top 3 in two sentences each.\n4. Turn the #1 project into a ready-to-use SKILL.md: YAML frontmatter (name, description), when to use it, setup steps, and one complete worked example.\n\nKeep the tone clear and confident. Flag anything you could not verify.',
      'zh-tw': '你是我的 AI 趨勢研究員。請檢視 GitHub 上{{timeframe}}熱門的 {{language}} 開源專案，聚焦在「{{focus}}」。\n\n1. 挑出最有潛力的 10 個專案，每個列出名稱、連結、星數成長，以及一句白話摘要。\n2. 剔除只是簡單包裝、已停止維護或授權不明的專案。\n3. 依「對小而精的團隊有多實用」重新排序，前 3 名各用兩句話說明理由。\n4. 把第 1 名整理成可以直接使用的 SKILL.md：包含 YAML 開頭資訊（name、description）、適用情境、安裝步驟，以及一個完整的實際範例。\n\n語氣清楚、有自信。無法查證的資訊請特別標註。',
      es: 'Eres mi explorador de investigación en IA. Revisa los repositorios de {{language}} en tendencia en GitHub de las {{timeframe}}, con foco en {{focus}}.\n\n1. Selecciona los 10 proyectos más prometedores. Para cada uno, indica nombre, enlace, crecimiento de estrellas y un resumen en lenguaje sencillo.\n2. Descarta los que sean envoltorios superficiales, estén abandonados o no tengan una licencia clara.\n3. Ordena el resto según su valor práctico para un equipo pequeño y ambicioso, y explica los 3 primeros en dos frases cada uno.\n4. Convierte el proyecto n.º 1 en un SKILL.md listo para usar: frontmatter YAML (name, description), cuándo usarlo, pasos de instalación y un ejemplo completo.\n\nMantén un tono claro y seguro. Señala todo lo que no hayas podido verificar.',
    },
  },
  {
    id: 2,
    cover: `${B}art/cover-2.webp`,
    category: 'Productivity',
    tools: 'ChatGPT · Claude · Google Sheets',
    verified: '2026-12-25',
    runtime: { en: '~2 min', 'zh-tw': '約 2 分鐘', es: '~2 min' },
    timeSaved: { en: 'Saves 3 hrs a month', 'zh-tw': '每月省下 3 小時', es: 'Ahorra 3 h al mes' },
    difficulty: { en: 'Beginner', 'zh-tw': '入門', es: 'Principiante' },
    title: {
      en: 'Receipts & Invoices → Organized Sheet',
      'zh-tw': '單據與發票：自動整理成清楚報表',
      es: 'Recibos y facturas → Hoja organizada',
    },
    tabTitle: { en: 'Receipts → Sheet', 'zh-tw': '單據整理', es: 'Recibos → Hoja' },
    summary: {
      en: 'Drop in a stack of receipts and invoices. Get back a clean, categorized spreadsheet ready for your accountant.',
      'zh-tw': '丟進一疊收據與發票，就能拿回分類清楚、可以直接交給會計的乾淨報表。',
      es: 'Sube un montón de recibos y facturas. Recibe una hoja limpia y categorizada, lista para tu contador.',
    },
    overview: {
      en: 'This workflow reads receipts and invoices in any format, extracts vendor, date, line items and tax, converts every amount into your home currency, assigns a clear expense category, and returns a spreadsheet-ready table plus a short monthly summary.',
      'zh-tw': '這套流程能讀取各種格式的收據與發票，擷取商家、日期、品項與稅額，把金額統一換算成你的常用幣別，自動歸類費用，最後產出可直接貼進試算表的表格與一份簡短的每月摘要。',
      es: 'Este flujo lee recibos y facturas en cualquier formato, extrae proveedor, fecha, conceptos e impuestos, convierte cada importe a tu moneda, asigna una categoría de gasto clara y devuelve una tabla lista para tu hoja de cálculo con un breve resumen mensual.',
    },
    steps: [
      { en: 'Read files', 'zh-tw': '讀取單據', es: 'Leer' },
      { en: 'Extract data', 'zh-tw': '擷取資料', es: 'Extraer' },
      { en: 'Categorize', 'zh-tw': '自動分類', es: 'Clasificar' },
      { en: 'Build sheet', 'zh-tw': '產出報表', es: 'Generar hoja' },
    ],
    inputs: [
      { key: 'source', label: { en: 'Document type', 'zh-tw': '單據類型', es: 'Tipo de documento' }, defaultValue: { en: 'PDF invoices and photo receipts', 'zh-tw': 'PDF 發票與收據照片', es: 'facturas PDF y fotos de recibos' } },
      { key: 'currency', label: { en: 'Home currency', 'zh-tw': '換算幣別', es: 'Moneda base' }, defaultValue: { en: 'USD', 'zh-tw': 'TWD', es: 'EUR' } },
    ],
    prompt: {
      en: 'You are my meticulous bookkeeping assistant. I will attach {{source}}.\n\nFor each document:\n1. Extract the vendor, date, invoice or receipt number, line items, subtotal, tax, and total.\n2. Convert every amount to {{currency}} using the exchange rate on the document date, and note the rate used.\n3. Assign one category: Software, Travel, Meals, Office, Contractors, Marketing, or Other.\n\nReturn a single table with the columns: Date | Vendor | Number | Category | Amount ({{currency}}) | Tax | Notes.\nThen add a short summary: total spend, spend by category, and anything that looks duplicated or unusual.',
      'zh-tw': '你是我細心可靠的記帳助理。我會附上{{source}}。\n\n請針對每一份單據：\n1. 擷取商家名稱、日期、發票或收據號碼、品項明細、小計、稅額與總額。\n2. 依單據日期的匯率，把所有金額換算成 {{currency}}，並註明使用的匯率。\n3. 歸入一個類別：軟體服務、差旅、餐飲、辦公用品、外包、行銷、其他。\n\n請輸出一張表格，欄位為：日期｜商家｜號碼｜類別｜金額（{{currency}}）｜稅額｜備註。\n最後附上簡短摘要：總支出、各類別支出，以及看起來重複或異常的項目。',
      es: 'Eres mi asistente de contabilidad, meticuloso y fiable. Adjuntaré {{source}}.\n\nPara cada documento:\n1. Extrae proveedor, fecha, número de factura o recibo, conceptos, subtotal, impuestos y total.\n2. Convierte cada importe a {{currency}} con el tipo de cambio de la fecha del documento e indica el tipo usado.\n3. Asigna una categoría: Software, Viajes, Comidas, Oficina, Contratistas, Marketing u Otros.\n\nDevuelve una sola tabla con las columnas: Fecha | Proveedor | Número | Categoría | Importe ({{currency}}) | Impuesto | Notas.\nDespués añade un breve resumen: gasto total, gasto por categoría y cualquier elemento que parezca duplicado o inusual.',
    },
  },
  {
    id: 3,
    cover: `${B}art/cover-3.webp`,
    category: 'Productivity',
    tools: 'Gmail · Claude · Text-to-Speech',
    verified: '2026-12-24',
    runtime: { en: '~4 min', 'zh-tw': '約 4 分鐘', es: '~4 min' },
    timeSaved: { en: 'Saves 30 min a day', 'zh-tw': '每天省下 30 分鐘', es: 'Ahorra 30 min al día' },
    difficulty: { en: 'Beginner', 'zh-tw': '入門', es: 'Principiante' },
    title: {
      en: 'Daily Newsletters → Morning Audio Brief',
      'zh-tw': '電子報精華：變成你的晨間語音簡報',
      es: 'Boletines diarios → Resumen de audio matinal',
    },
    tabTitle: { en: 'Morning Brief', 'zh-tw': '晨間簡報', es: 'Resumen matinal' },
    summary: {
      en: 'Turn the newsletters piling up in your inbox into a crisp audio brief you can listen to over coffee.',
      'zh-tw': '把信箱裡堆積的電子報，變成一段喝咖啡時就能聽完的精華語音簡報。',
      es: 'Convierte los boletines acumulados en tu bandeja en un resumen de audio claro para escuchar con el café.',
    },
    overview: {
      en: 'This workflow gathers today’s newsletters from the sources you choose, removes duplicates across them, selects the five stories that matter most, and writes a natural, broadcast-style script timed to your preferred length — ready for any text-to-speech voice.',
      'zh-tw': '這套流程會彙整你指定來源的今日電子報，合併重複的新聞，挑出最重要的五則，並依你想要的長度寫成自然流暢的廣播稿，可直接交給任何語音合成工具朗讀。',
      es: 'Este flujo reúne los boletines de hoy de las fuentes que elijas, elimina duplicados, selecciona las cinco noticias más importantes y escribe un guion natural, estilo radio, ajustado a la duración que prefieras y listo para cualquier voz sintética.',
    },
    steps: [
      { en: 'Collect', 'zh-tw': '彙整來源', es: 'Reunir' },
      { en: 'Pick top 5', 'zh-tw': '精選五則', es: 'Elegir 5' },
      { en: 'Write script', 'zh-tw': '撰寫講稿', es: 'Escribir' },
      { en: 'Voice brief', 'zh-tw': '語音輸出', es: 'Narrar' },
    ],
    inputs: [
      { key: 'sources', label: { en: 'Newsletters', 'zh-tw': '電子報來源', es: 'Boletines' }, defaultValue: 'Morning Brew, TLDR AI, The Verge' },
      { key: 'duration', label: { en: 'Listening time', 'zh-tw': '收聽長度', es: 'Duración' }, defaultValue: { en: '5 minutes', 'zh-tw': '5 分鐘', es: '5 minutos' } },
    ],
    prompt: {
      en: 'You are the host of my private morning briefing. Using today’s editions of {{sources}}:\n\n1. Merge overlapping stories and pick the 5 that matter most to a busy founder.\n2. Write a {{duration}} script in a warm, confident, conversational voice.\n3. Structure: a 20-second opener, five segments (what happened, why it matters, what to watch), and a 20-second sign-off with one key takeaway.\n4. Use short sentences that sound natural when read aloud. Mark natural pauses with “—”.\n\nEnd with a list of the original links so I can read more later.',
      'zh-tw': '你是我專屬晨間簡報的主持人。請根據今天的 {{sources}}：\n\n1. 合併重複的新聞，挑出對忙碌創業者最重要的 5 則。\n2. 寫一份約 {{duration}} 的講稿，語氣溫暖、自信，像在聊天一樣自然。\n3. 結構：20 秒開場、五個段落（發生什麼事、為什麼重要、接下來該關注什麼），以及 20 秒結尾並給出一個關鍵重點。\n4. 句子要短，念出來自然順口；需要停頓的地方用「—」標示。\n\n最後附上原始文章連結，方便我之後延伸閱讀。',
      es: 'Eres el presentador de mi resumen matinal privado. Con las ediciones de hoy de {{sources}}:\n\n1. Une las noticias repetidas y elige las 5 más importantes para un fundador ocupado.\n2. Escribe un guion de {{duration}} con un tono cálido, seguro y conversacional.\n3. Estructura: una apertura de 20 segundos, cinco bloques (qué pasó, por qué importa, qué vigilar) y un cierre de 20 segundos con una idea clave.\n4. Usa frases cortas que suenen naturales en voz alta. Marca las pausas con “—”.\n\nTermina con la lista de enlaces originales para leer más tarde.',
    },
  },
  {
    id: 4,
    cover: `${B}art/cover-4.webp`,
    category: 'Build',
    tools: 'Claude Code · Codex · GitHub',
    verified: '2026-12-26',
    runtime: { en: '~4 min', 'zh-tw': '約 4 分鐘', es: '~4 min' },
    timeSaved: { en: 'Saves 2 hrs per review', 'zh-tw': '每次審查省下 2 小時', es: 'Ahorra 2 h por revisión' },
    difficulty: { en: 'Advanced', 'zh-tw': '進階', es: 'Avanzado' },
    title: {
      en: 'Smart Project & Code Review',
      'zh-tw': '專案與程式碼智慧審查',
      es: 'Revisión inteligente de proyectos y código',
    },
    tabTitle: { en: 'Code Review', 'zh-tw': '程式碼審查', es: 'Revisión de código' },
    summary: {
      en: 'Get a senior-level second opinion on any project: a clear architecture map plus a prioritized, line-by-line review.',
      'zh-tw': '為任何專案請一位資深顧問把關：清楚的架構圖，加上依優先順序排列的逐行審查建議。',
      es: 'Obtén una segunda opinión de nivel senior: un mapa claro de la arquitectura y una revisión línea a línea priorizada.',
    },
    overview: {
      en: 'This workflow maps a repository’s structure and module boundaries, highlights architectural strengths and risks, then reviews the latest pull request against your chosen priorities — returning a diagram, a risk summary, and specific, ready-to-post review comments.',
      'zh-tw': '這套流程會先梳理專案的結構與模組邊界，點出架構上的優點與風險，再依你設定的重點審查最新的 Pull Request，最後交付架構圖、風險摘要，以及可直接貼上的具體審查意見。',
      es: 'Este flujo mapea la estructura y los límites de módulos de un repositorio, señala fortalezas y riesgos de arquitectura y revisa el último pull request según tus prioridades, devolviendo un diagrama, un resumen de riesgos y comentarios concretos listos para publicar.',
    },
    steps: [
      { en: 'Map project', 'zh-tw': '梳理架構', es: 'Mapear' },
      { en: 'Spot risks', 'zh-tw': '找出風險', es: 'Detectar' },
      { en: 'Review PR', 'zh-tw': '審查變更', es: 'Revisar PR' },
      { en: 'Report', 'zh-tw': '交付建議', es: 'Informar' },
    ],
    inputs: [
      { key: 'repo', label: { en: 'Repository', 'zh-tw': '專案儲存庫', es: 'Repositorio' }, defaultValue: 'acme/web-app' },
      { key: 'focus', label: { en: 'Review priorities', 'zh-tw': '審查重點', es: 'Prioridades' }, defaultValue: { en: 'security and performance', 'zh-tw': '資安與效能', es: 'seguridad y rendimiento' } },
    ],
    prompt: {
      en: 'Act as a principal engineer reviewing the {{repo}} repository.\n\nPart 1 — Architecture\n1. Summarize what the project does in two sentences.\n2. Map the main modules and how they depend on each other, as a Mermaid diagram.\n3. List the top 3 architectural strengths and the top 3 risks.\n\nPart 2 — Pull request review\nReview the latest pull request with a focus on {{focus}}.\n- Group findings as Must fix, Should fix, and Nice to have.\n- For each finding, cite the file and line, explain the impact in one sentence, and suggest the exact change.\n\nBe direct, specific, and kind. Do not invent files you cannot see.',
      'zh-tw': '請以首席工程師的角度審查 {{repo}} 這個專案。\n\n第一部分：架構\n1. 用兩句話說明這個專案在做什麼。\n2. 以 Mermaid 圖表畫出主要模組與彼此的相依關係。\n3. 列出架構上最大的 3 個優點與 3 個風險。\n\n第二部分：Pull Request 審查\n請以「{{focus}}」為重點，審查最新的 Pull Request。\n- 將發現分為：必須修正、建議修正、可以更好。\n- 每一項都標明檔案與行數，用一句話說明影響，並提出具體的修改方式。\n\n請直接、具體，也保持友善。看不到的檔案不要自行假設。',
      es: 'Actúa como ingeniero principal revisando el repositorio {{repo}}.\n\nParte 1 — Arquitectura\n1. Resume en dos frases qué hace el proyecto.\n2. Mapea los módulos principales y sus dependencias en un diagrama Mermaid.\n3. Enumera las 3 principales fortalezas y los 3 principales riesgos de arquitectura.\n\nParte 2 — Revisión del pull request\nRevisa el último pull request con foco en {{focus}}.\n- Agrupa los hallazgos en: Imprescindible, Recomendable y Opcional.\n- Para cada uno, cita archivo y línea, explica el impacto en una frase y sugiere el cambio exacto.\n\nSé directo, específico y amable. No inventes archivos que no puedas ver.',
    },
  },
  {
    id: 5,
    cover: `${B}art/cover-5.webp`,
    category: 'Productivity',
    tools: 'Gmail · Claude · HubSpot · Slack',
    verified: '2026-12-23',
    runtime: { en: '~2 min', 'zh-tw': '約 2 分鐘', es: '~2 min' },
    timeSaved: { en: 'Saves 1 hr a day', 'zh-tw': '每天省下 1 小時', es: 'Ahorra 1 h al día' },
    difficulty: { en: 'Intermediate', 'zh-tw': '中階', es: 'Intermedio' },
    title: {
      en: 'Inbox Triage & Smart Lead Routing',
      'zh-tw': '收件匣分流：自動回覆與商機分派',
      es: 'Clasificación de bandeja y enrutamiento de leads',
    },
    tabTitle: { en: 'Inbox Triage', 'zh-tw': '收件匣分流', es: 'Bandeja de entrada' },
    summary: {
      en: 'Sort every incoming message in seconds, draft thoughtful replies, and send your hottest leads straight to the right person.',
      'zh-tw': '幾秒內分類每一封來信，草擬貼心回覆，並把最有潛力的商機直接交給對的人。',
      es: 'Clasifica cada mensaje en segundos, redacta respuestas cuidadas y envía tus mejores leads directo a la persona indicada.',
    },
    overview: {
      en: 'This workflow reads new emails and form submissions, sorts them by intent, scores potential customers on fit and urgency, routes high-value leads to your CRM with context, and drafts a personal reply for each message that deserves one.',
      'zh-tw': '這套流程會讀取新進的郵件與表單，依來意自動分類，依契合度與急迫性為潛在客戶評分，把高價值商機連同背景資訊送進你的 CRM，並為值得回覆的每封信草擬一份個人化回覆。',
      es: 'Este flujo lee los nuevos correos y formularios, los clasifica por intención, puntúa a los posibles clientes por encaje y urgencia, envía los leads de alto valor a tu CRM con contexto y redacta una respuesta personal para cada mensaje que lo merezca.',
    },
    steps: [
      { en: 'Read inbox', 'zh-tw': '讀取來信', es: 'Leer' },
      { en: 'Sort intent', 'zh-tw': '判斷來意', es: 'Clasificar' },
      { en: 'Score leads', 'zh-tw': '商機評分', es: 'Puntuar' },
      { en: 'Route & reply', 'zh-tw': '分派回覆', es: 'Enrutar' },
    ],
    inputs: [
      { key: 'crm', label: { en: 'Your CRM', 'zh-tw': '使用的 CRM', es: 'Tu CRM' }, defaultValue: 'HubSpot' },
      { key: 'threshold', label: { en: 'Hot lead score (0–100)', 'zh-tw': '高潛力門檻（0–100）', es: 'Puntuación mínima (0–100)' }, defaultValue: '75' },
    ],
    prompt: {
      en: 'You are my inbox chief of staff. For each new email or form submission:\n\n1. Classify it as: Sales lead, Customer support, Partnership, Recruiting, or Low priority.\n2. For sales leads, score 0–100 based on company fit, stated budget, timeline, and seniority of the sender. Explain the score in one line.\n3. If the score is {{threshold}} or higher, prepare a {{crm}} entry: company, contact, need, score, and a suggested next step.\n4. Draft a short, warm, personal reply for every message that needs one — matching the sender’s language and tone.\n\nReturn a summary table first, then the drafts.',
      'zh-tw': '你是我的郵件管理助理。請針對每一封新郵件或表單：\n\n1. 分類為：業務商機、客戶支援、合作提案、人才招募，或低優先。\n2. 若是業務商機，依公司契合度、提及的預算、時程與寄件人職級評分 0–100，並用一句話說明理由。\n3. 分數達 {{threshold}} 分以上者，請準備一筆 {{crm}} 資料：公司、聯絡人、需求、分數與建議的下一步。\n4. 為每封需要回覆的信，草擬一封簡短、溫暖且個人化的回覆，語言與語氣要配合寄件人。\n\n請先提供一張摘要表，再附上各封回覆草稿。',
      es: 'Eres el jefe de gabinete de mi bandeja de entrada. Para cada correo o formulario nuevo:\n\n1. Clasifícalo como: Lead de ventas, Soporte, Alianza, Selección o Baja prioridad.\n2. Para los leads de ventas, puntúa de 0 a 100 según encaje de la empresa, presupuesto, plazos y cargo del remitente. Explica la puntuación en una línea.\n3. Si la puntuación es {{threshold}} o más, prepara una ficha para {{crm}}: empresa, contacto, necesidad, puntuación y siguiente paso sugerido.\n4. Redacta una respuesta breve, cálida y personal para cada mensaje que la necesite, en el idioma y tono del remitente.\n\nDevuelve primero una tabla resumen y luego los borradores.',
    },
  },
  {
    id: 6,
    cover: `${B}art/cover-6.webp`,
    category: 'Research',
    tools: 'ChatGPT · Claude · Perplexity',
    verified: '2026-12-25',
    runtime: { en: '~8 min', 'zh-tw': '約 8 分鐘', es: '~8 min' },
    timeSaved: { en: 'Saves 2 days per report', 'zh-tw': '每份報告省下 2 天', es: 'Ahorra 2 días por informe' },
    difficulty: { en: 'Advanced', 'zh-tw': '進階', es: 'Avanzado' },
    title: {
      en: 'Deep Market & Competitor Research',
      'zh-tw': '市場與競品：一鍵產出高階研究簡報',
      es: 'Investigación profunda de mercado y competencia',
    },
    tabTitle: { en: 'Market Research', 'zh-tw': '市場研究', es: 'Investigación' },
    summary: {
      en: 'Get a consultant-grade briefing on any company and its market — positioning, pricing, strengths, and where to win.',
      'zh-tw': '針對任何公司與市場，產出顧問等級的研究簡報：定位、定價、優劣勢，以及你的致勝切入點。',
      es: 'Obtén un informe de nivel consultoría sobre cualquier empresa y su mercado: posicionamiento, precios, fortalezas y dónde ganar.',
    },
    overview: {
      en: 'This workflow researches a target company across positioning, pricing, product, team and funding, compares it with its five closest competitors, and delivers an executive-ready brief with a SWOT analysis, a positioning map, and three concrete strategic moves.',
      'zh-tw': '這套流程會從定位、定價、產品、團隊與募資等面向研究目標公司，與五家最接近的競爭對手比較，最後交付一份主管等級的簡報，包含 SWOT 分析、市場定位圖與三項具體的策略建議。',
      es: 'Este flujo investiga una empresa en posicionamiento, precios, producto, equipo y financiación, la compara con sus cinco competidores más cercanos y entrega un informe listo para dirección con un análisis DAFO, un mapa de posicionamiento y tres movimientos estratégicos concretos.',
    },
    steps: [
      { en: 'Research', 'zh-tw': '深入研究', es: 'Investigar' },
      { en: 'Compare', 'zh-tw': '競品比較', es: 'Comparar' },
      { en: 'Analyze', 'zh-tw': '策略分析', es: 'Analizar' },
      { en: 'Brief', 'zh-tw': '產出簡報', es: 'Informe' },
    ],
    inputs: [
      { key: 'company', label: { en: 'Company', 'zh-tw': '目標公司', es: 'Empresa' }, defaultValue: 'Notion' },
      { key: 'market', label: { en: 'Market', 'zh-tw': '市場領域', es: 'Mercado' }, defaultValue: { en: 'AI productivity tools', 'zh-tw': 'AI 生產力工具', es: 'herramientas de productividad con IA' } },
    ],
    prompt: {
      en: 'You are a senior strategy consultant. Prepare an executive brief on {{company}} in the {{market}} market.\n\nResearch and summarize:\n1. Positioning and core promise to customers.\n2. Pricing and packaging.\n3. Product strengths and notable gaps.\n4. Team, recent hires, and funding.\n5. The five closest competitors, compared in one table.\n\nThen deliver:\n- A SWOT analysis.\n- A simple 2×2 positioning map (describe the axes and where each player sits).\n- Three specific strategic moves a challenger could make in the next 6 months.\n\nCite your sources and clearly mark any estimates.',
      'zh-tw': '你是一位資深策略顧問。請為 {{company}} 在「{{market}}」市場的表現，準備一份主管簡報。\n\n請研究並整理：\n1. 品牌定位與對客戶的核心承諾。\n2. 定價與方案設計。\n3. 產品優勢與明顯不足。\n4. 團隊、近期重要人事與募資狀況。\n5. 五家最接近的競爭對手，整理成一張比較表。\n\n接著提供：\n- SWOT 分析。\n- 一張簡單的 2×2 市場定位圖（說明兩軸以及各家的位置）。\n- 挑戰者在未來 6 個月可以採取的 3 項具體策略。\n\n請註明資料來源，推估的數字請清楚標示。',
      es: 'Eres un consultor de estrategia sénior. Prepara un informe ejecutivo sobre {{company}} en el mercado de {{market}}.\n\nInvestiga y resume:\n1. Posicionamiento y promesa central al cliente.\n2. Precios y planes.\n3. Fortalezas del producto y carencias notables.\n4. Equipo, fichajes recientes y financiación.\n5. Los cinco competidores más cercanos, comparados en una tabla.\n\nDespués entrega:\n- Un análisis DAFO.\n- Un mapa de posicionamiento 2×2 (describe los ejes y dónde se sitúa cada uno).\n- Tres movimientos estratégicos concretos que un retador podría hacer en los próximos 6 meses.\n\nCita tus fuentes y marca claramente cualquier estimación.',
    },
  },
]

export const categoryMap: Record<Category, T> = {
  Build: { en: 'Build', 'zh-tw': '開發', es: 'Desarrollo' },
  Productivity: { en: 'Productivity', 'zh-tw': '效率', es: 'Productividad' },
  Research: { en: 'Research', 'zh-tw': '研究', es: 'Investigación' },
}

/* ── Prompt helpers shared by Hero + Drawer ─────────────────── */

export const VAR_RE = /\{\{([^}]+)\}\}/g

/** Per-workflow parameter edits keyed by exhibit id. */
export type WorkflowEdits = Record<number, Record<string, string>>

export function fillPrompt(template: string, vars: Record<string, string>) {
  return template.replace(VAR_RE, (_, key: string) => {
    const v = vars[key]
    return v && v.trim() ? v : `{{${key}}}`
  })
}

export function splitPrompt(template: string) {
  return template.split(/(\{\{[^}]+\}\})/)
}

/* ── Live simulator content (localized sample output) ───────── */

export const simContent = {
  repos: [
    {
      owner: 'lumen-labs',
      suffix: 'forge',
      stars: 12.4,
      velocity: '+1.8k',
      desc: {
        en: 'Production-ready {focus} toolkit with evals, tracing, and one-command deploys.',
        'zh-tw': '可直接上線的「{focus}」工具組，內建評測、追蹤與一鍵部署。',
        es: 'Kit de {focus} listo para producción con evaluaciones, trazas y despliegue en un comando.',
      } as T,
    },
    {
      owner: 'northwind-ai',
      suffix: 'bench',
      stars: 8.7,
      velocity: '+1.1k',
      desc: {
        en: 'Reproducible benchmarks comparing {focus} patterns across leading models.',
        'zh-tw': '可重現的基準測試，橫向比較主流模型上的「{focus}」做法。',
        es: 'Benchmarks reproducibles que comparan patrones de {focus} entre los modelos líderes.',
      } as T,
    },
    {
      owner: 'quiet-harbor',
      suffix: 'recipes',
      stars: 5.2,
      velocity: '+640',
      desc: {
        en: 'Curated, copy-paste {focus} recipes with tests and real-world examples.',
        'zh-tw': '精選「{focus}」實作範例，附測試與真實案例，可直接複製使用。',
        es: 'Recetas de {focus} listas para copiar, con pruebas y ejemplos reales.',
      } as T,
    },
  ],
  ledger: [
    { day: 2, vendor: 'Figma', usd: 45, cat: { en: 'Software', 'zh-tw': '軟體訂閱', es: 'Software' } as T },
    { day: 5, vendor: 'AWS', usd: 312.4, cat: { en: 'Cloud', 'zh-tw': '雲端服務', es: 'Nube' } as T },
    { day: 9, vendor: 'Uber', usd: 28.6, cat: { en: 'Travel', 'zh-tw': '交通差旅', es: 'Viajes' } as T },
    { day: 14, vendor: 'Blue Bottle', usd: 18.2, cat: { en: 'Meals', 'zh-tw': '餐飲', es: 'Comidas' } as T },
    { day: 21, vendor: 'MUJI', usd: 64.9, cat: { en: 'Office', 'zh-tw': '辦公用品', es: 'Oficina' } as T },
  ],
  /** Units of currency per 1 USD (illustrative demo rates). */
  rates: { USD: 1, TWD: 32.4, EUR: 0.92, GBP: 0.79, JPY: 155, CNY: 7.2, HKD: 7.8, MXN: 17.1, CAD: 1.36, AUD: 1.52, KRW: 1350, SGD: 1.34 } as Record<string, number>,
  chapterSource: {
    en: 'Top stories from {source}',
    'zh-tw': '{source} 重點摘要',
    es: 'Lo más destacado de {source}',
  } as T,
  chapterSnippet: {
    en: 'Three headlines from {source}, condensed into what matters for your day and why.',
    'zh-tw': '從 {source} 挑出三則重點新聞，濃縮成今天最需要知道的事與原因。',
    es: 'Tres titulares de {source}, resumidos en lo que importa para tu día y por qué.',
  } as T,
  chapterWrap: { en: 'Key takeaways', 'zh-tw': '今日重點整理', es: 'Conclusiones clave' } as T,
  chapterWrapSnippet: {
    en: 'A {duration} recap: the one trend to watch and two actions worth taking today.',
    'zh-tw': '{duration}精華回顧：一個值得關注的趨勢，加上今天就能採取的兩個行動。',
    es: 'Resumen de {duration}: la tendencia a seguir y dos acciones para hoy.',
  } as T,
}

/** Extra trilingual intent keywords per workflow (search tags for the ⌘K matcher). */
export const searchTags: Record<number, T> = {
  1: {
    en: 'github repos open source trending skill discovery scout agents',
    'zh-tw': 'GitHub 開源 專案 熱門 技能 情報 追蹤 新專案',
    es: 'github repositorios código abierto tendencias skill novedades',
  },
  2: {
    en: 'expenses bills receipts invoices bookkeeping accounting spreadsheet budget',
    'zh-tw': '帳單 帳本 記帳 發票 收據 報帳 支出 費用 試算表 月結',
    es: 'gastos facturas recibos contabilidad hoja de cálculo presupuesto',
  },
  3: {
    en: 'newsletter email digest audio podcast morning brief summary',
    'zh-tw': '電子報 新聞 摘要 語音 播客 晨間 簡報',
    es: 'boletines correo resumen audio pódcast mañana noticias',
  },
  4: {
    en: 'code review pull request architecture bugs security refactor github',
    'zh-tw': '程式碼 審查 架構 錯誤 資安 重構 PR',
    es: 'revisión de código pull request arquitectura errores seguridad',
  },
  5: {
    en: 'inbox email triage leads sales crm reply',
    'zh-tw': '收件匣 信件 郵件 分流 潛在客戶 業務 回覆',
    es: 'bandeja correo clasificar clientes potenciales ventas responder',
  },
  6: {
    en: 'market research competitors competitor teardown analysis strategy',
    'zh-tw': '市場 研究 競品 競爭對手 分析 策略',
    es: 'investigación de mercado competidores competencia análisis estrategia',
  },
}
