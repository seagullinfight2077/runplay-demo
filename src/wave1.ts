import { useSyncExternalStore } from 'react'
import type { Lang } from './i18n'
import { isValidUrl } from './data'

/* ── Types (field names mirror public/data/wave1-live-feed.json exactly) ── */

/** The feed's language keys. Note the capital "TW" — the app's Lang is 'zh-tw'. */
export type FeedLang = 'en' | 'zh-TW'
export type Bilingual = Partial<Record<FeedLang, string>>

export interface FeedSource {
  id?: string
  name?: string
  endpoint?: string
  official?: boolean
}

export interface FeedRanking {
  score: number | null
  weightedEngagement: number | null
  ageDays: number | null
  method?: string
}

export interface ModelUpdate {
  id: string
  title: string
  summary: string
  provider: string
  platform: string
  url: string
  originalUrl?: string
  publishedAt: string
  publishedDate: string
  freshness?: string
  source?: FeedSource
  tags?: string[]
  category?: string
  skillMd?: string
}

export interface TrendingSkill extends Omit<ModelUpdate, 'category'> {
  rank: number
  ranking?: FeedRanking
  metrics?: Record<string, number | null | undefined>
  category: string
  license?: string | null
}

export interface OfficialPricing {
  key?: string
  model: string
  inputPerMillion: number | null
  outputPerMillion: number | null
  cachedInputPerMillion?: number | null
  status?: string
  tier?: string
  sourceUrl?: string
  checkedAt?: string
}

export interface ToolPricing {
  key?: string
  name: string
  discount?: number | null
  priceUsd?: number | null
  unit?: string
  status?: string
  sourceUrl?: string
  description?: string
  descriptionZh?: string
}

export interface CostScenario {
  model: string
  tier?: string
  inputTokens: number
  outputTokens: number
  runs: number
  estimatedRunCostUsd: number | null
  estimatedTotalUsd: number | null
  formula?: string
  status?: string
  sourceUrl?: string
}

export interface ArticleSource {
  title: string
  url: string
  publishedDate?: string | null
  publishedAt?: string | null
  kind?: string
}

export interface ArticleSection {
  heading: string
  body: string
}

export interface Article {
  id: string
  slug: string
  category: string
  status: string
  generation?: string
  publishedAt: string
  title: Bilingual
  summary: Bilingual
  recipeIds?: string[]
  sources: ArticleSource[]
  recipe: {
    aiModel: string
    toolchain: string[]
    outcome: Bilingual
    formula?: Bilingual
  }
  cost: {
    status: string
    currency: string
    officialPricing: OfficialPricing[]
    officialToolPricing?: ToolPricing[]
    estimatedRunCostUsd: number | null
    scenarios: CostScenario[]
    measuredRunCostUsd: number | null
    notes?: Bilingual
  }
  sections: Partial<Record<FeedLang, ArticleSection[]>>
  takeaway: Bilingual
  skillMd: Bilingual
}

export interface McpEntry {
  id: string
  type?: string
  title: string
  url?: string
  publishedAt?: string
  category?: string
  provider?: string
  summary?: string
  score?: number | null
}

export interface Wave1SourceStatus {
  id: string
  name: string
  provider?: string
  section?: string
  status?: string
}

export interface Wave1Feed {
  schemaVersion: string
  generatedAt: string
  generatedAtTaipei?: string
  counts?: Record<string, number>
  sources: Wave1SourceStatus[]
  modelUpdates: ModelUpdate[]
  trendingSkills: TrendingSkill[]
  articles: Article[]
  mcpIndex: McpEntry[]
}

/* ── Language mapping ───────────────────────────────────────── */

/** zh-tw → "zh-TW"; English for 'en' and 'es' (the feed ships en + zh-TW only). */
export function feedLang(lang: Lang): FeedLang {
  return lang === 'zh-tw' ? 'zh-TW' : 'en'
}

export function pick(b: Bilingual | undefined, lang: Lang): string {
  if (!b) return ''
  return b[feedLang(lang)] ?? b.en ?? b['zh-TW'] ?? ''
}

export function pickSections(a: Article, lang: Lang): ArticleSection[] {
  const own = a.sections[feedLang(lang)]
  return own && own.length > 0 ? own : (a.sections.en ?? [])
}

/* ── Safety + formatting helpers ────────────────────────────── */

/** Only http(s) URLs with a host and no credentials ever become links. */
export const safeUrl = (u: unknown): string | null => (typeof u === 'string' && isValidUrl(u) ? u : null)

export const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

export function compactNumber(n: number, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
  } catch {
    return String(n)
  }
}

/**
 * USD that never rounds away real feed digits: at least 2 decimals, up to 6
 * (strips only trailing zeros), so $0.0315 stays $0.0315 and $5.4 → $5.40.
 */
export function usd(n: number): string {
  const fixed = n.toFixed(6).replace(/0+$/, '')
  const [int, frac = ''] = fixed.split('.')
  return `$${int}.${frac.padEnd(2, '0')}`
}

/** True only for prices the feed marks as verified against the official source. */
export const isVerifiedOfficial = (status: unknown) => status === 'verified_official'

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/**
 * Feed calendar date ("YYYY-MM-DD"). The feed derives publishedDate as the UTC
 * date of publishedAt, so timestamps are reduced the same way.
 */
export function calendarDate(v: unknown): string {
  if (typeof v !== 'string') return ''
  if (DATE_ONLY.test(v)) return v
  const t = Date.parse(v)
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : ''
}

/** Format a feed calendar date identically in every timezone (rendered in UTC). */
export function formatFeedDate(v: unknown, locale: string): string {
  const d = calendarDate(v)
  if (!d) return ''
  try {
    return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
      new Date(`${d}T00:00:00Z`),
    )
  } catch {
    return d
  }
}

/* ── Lab groups for the model-updates radar ─────────────────── */

export type Lab = 'all' | 'anthropic' | 'openai' | 'google' | 'xai' | 'open'
export const LABS: Lab[] = ['all', 'anthropic', 'openai', 'google', 'xai', 'open']

/** "Open Source" groups the open-weight labs the feed reports separately. */
const OPEN_PROVIDERS = new Set(['open source', 'deepseek', 'qwen'])

export function labOf(provider: string): Exclude<Lab, 'all'> | null {
  const p = provider.trim().toLowerCase()
  if (p === 'anthropic') return 'anthropic'
  if (p === 'openai') return 'openai'
  if (p === 'google') return 'google'
  if (p === 'xai') return 'xai'
  if (OPEN_PROVIDERS.has(p)) return 'open'
  return null
}

export function byPublishedDesc<T extends { publishedAt: string; id: string }>(list: T[]): T[] {
  const t = (s: string) => {
    const v = Date.parse(s)
    return Number.isFinite(v) ? v : 0
  }
  return [...list].sort((a, b) => t(b.publishedAt) - t(a.publishedAt) || a.id.localeCompare(b.id))
}

export function byRank(list: TrendingSkill[]): TrendingSkill[] {
  const r = (s: TrendingSkill) => (isNum(s.rank) ? s.rank : Number.MAX_SAFE_INTEGER)
  const sc = (s: TrendingSkill) => (isNum(s.ranking?.score) ? s.ranking!.score! : -1)
  return [...list].sort((a, b) => r(a) - r(b) || sc(b) - sc(a) || a.id.localeCompare(b.id))
}

/* ── Defensive normalization (a malformed feed must never crash the page) ── */

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const optStr = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)
const numOrNull = (v: unknown): number | null => (isNum(v) ? v : null)
const strList = (v: unknown): string[] => arr(v).filter((x): x is string => typeof x === 'string')

function bilingual(v: unknown): Bilingual {
  if (typeof v === 'string') return { en: v }
  if (!isObj(v)) return {}
  const out: Bilingual = {}
  if (typeof v.en === 'string') out.en = v.en
  if (typeof v['zh-TW'] === 'string') out['zh-TW'] = v['zh-TW']
  return out
}

function source(v: unknown): FeedSource | undefined {
  if (!isObj(v)) return undefined
  return { id: optStr(v.id), name: optStr(v.name), endpoint: optStr(v.endpoint), official: v.official === true }
}

/** Common item fields; null when the row lacks an id, title or any usable date. */
function baseItem(v: unknown): ModelUpdate | null {
  if (!isObj(v)) return null
  const id = str(v.id)
  const title = str(v.title)
  const publishedDate = calendarDate(v.publishedDate) || calendarDate(v.publishedAt)
  if (!id || !title || !publishedDate) return null
  const publishedAt = Number.isFinite(Date.parse(str(v.publishedAt))) ? str(v.publishedAt) : `${publishedDate}T00:00:00.000Z`
  return {
    id,
    title,
    summary: str(v.summary),
    provider: str(v.provider),
    platform: str(v.platform),
    url: str(v.url),
    originalUrl: optStr(v.originalUrl),
    publishedAt,
    publishedDate,
    freshness: optStr(v.freshness),
    source: source(v.source),
    tags: strList(v.tags),
    category: optStr(v.category),
    skillMd: optStr(v.skillMd),
  }
}

function skillItem(v: unknown): TrendingSkill | null {
  const b = baseItem(v)
  if (!b || !isObj(v)) return null
  const metrics: Record<string, number | null> = {}
  if (isObj(v.metrics)) for (const [k, m] of Object.entries(v.metrics)) metrics[k] = numOrNull(m)
  const r = isObj(v.ranking) ? v.ranking : null
  return {
    ...b,
    rank: isNum(v.rank) ? v.rank : Number.MAX_SAFE_INTEGER,
    ranking: r
      ? { score: numOrNull(r.score), weightedEngagement: numOrNull(r.weightedEngagement), ageDays: numOrNull(r.ageDays), method: optStr(r.method) }
      : undefined,
    metrics,
    category: str(v.category),
    license: optStr(v.license) ?? null,
  }
}

function sectionList(v: unknown): ArticleSection[] {
  return arr(v)
    .filter(isObj)
    .map(s => ({ heading: str(s.heading), body: str(s.body) }))
    .filter(s => s.heading || s.body)
}

function articleItem(v: unknown): Article | null {
  if (!isObj(v)) return null
  const id = str(v.id)
  const title = bilingual(v.title)
  if (!id || !(title.en || title['zh-TW'])) return null
  const recipe = isObj(v.recipe) ? v.recipe : {}
  const cost = isObj(v.cost) ? v.cost : {}
  const sections = isObj(v.sections) ? v.sections : {}
  return {
    id,
    slug: str(v.slug) || id,
    category: str(v.category),
    status: str(v.status),
    generation: optStr(v.generation),
    publishedAt: calendarDate(v.publishedAt) ? str(v.publishedAt) : '',
    title,
    summary: bilingual(v.summary),
    recipeIds: strList(v.recipeIds),
    sources: arr(v.sources)
      .filter(isObj)
      .filter(s => str(s.url) && str(s.title))
      .map(s => ({
        title: str(s.title),
        url: str(s.url),
        publishedDate: calendarDate(s.publishedDate) || null,
        publishedAt: optStr(s.publishedAt) ?? null,
        kind: optStr(s.kind),
      })),
    recipe: {
      aiModel: str(recipe.aiModel),
      toolchain: strList(recipe.toolchain),
      outcome: bilingual(recipe.outcome),
      formula: bilingual(recipe.formula),
    },
    cost: {
      status: str(cost.status),
      currency: str(cost.currency) || 'USD',
      officialPricing: arr(cost.officialPricing)
        .filter(isObj)
        .filter(p => str(p.model))
        .map(p => ({
          key: optStr(p.key),
          model: str(p.model),
          inputPerMillion: numOrNull(p.inputPerMillion),
          outputPerMillion: numOrNull(p.outputPerMillion),
          cachedInputPerMillion: numOrNull(p.cachedInputPerMillion),
          status: optStr(p.status),
          tier: optStr(p.tier),
          sourceUrl: optStr(p.sourceUrl),
          checkedAt: optStr(p.checkedAt),
        })),
      officialToolPricing: arr(cost.officialToolPricing)
        .filter(isObj)
        .filter(t => str(t.name))
        .map(t => ({
          key: optStr(t.key),
          name: str(t.name),
          discount: numOrNull(t.discount),
          priceUsd: numOrNull(t.priceUsd),
          unit: optStr(t.unit),
          status: optStr(t.status),
          sourceUrl: optStr(t.sourceUrl),
          description: optStr(t.description),
          descriptionZh: optStr(t.descriptionZh),
        })),
      estimatedRunCostUsd: numOrNull(cost.estimatedRunCostUsd),
      scenarios: arr(cost.scenarios)
        .filter(isObj)
        .filter(c => str(c.model))
        .map(c => ({
          model: str(c.model),
          tier: optStr(c.tier),
          inputTokens: isNum(c.inputTokens) ? c.inputTokens : NaN,
          outputTokens: isNum(c.outputTokens) ? c.outputTokens : NaN,
          runs: isNum(c.runs) ? c.runs : NaN,
          estimatedRunCostUsd: numOrNull(c.estimatedRunCostUsd),
          estimatedTotalUsd: numOrNull(c.estimatedTotalUsd),
          formula: optStr(c.formula),
          status: optStr(c.status),
          sourceUrl: optStr(c.sourceUrl),
        })),
      measuredRunCostUsd: numOrNull(cost.measuredRunCostUsd),
      notes: bilingual(cost.notes),
    },
    sections: { en: sectionList(sections.en), 'zh-TW': sectionList(sections['zh-TW']) },
    takeaway: bilingual(v.takeaway),
    skillMd: bilingual(v.skillMd),
  }
}

const keep = <T>(list: unknown[], f: (v: unknown) => T | null): T[] => list.map(f).filter((x): x is T => x !== null)

function normalize(raw: unknown): Wave1Feed {
  if (!isObj(raw)) throw new Error('Invalid feed')
  const d = raw
  return {
    schemaVersion: str(d.schemaVersion),
    generatedAt: Number.isFinite(Date.parse(str(d.generatedAt))) ? str(d.generatedAt) : '',
    generatedAtTaipei: optStr(d.generatedAtTaipei),
    counts: isObj(d.counts) ? (d.counts as Record<string, number>) : undefined,
    sources: arr(d.sources)
      .filter(isObj)
      .filter(s => str(s.id) || str(s.name))
      .map(s => ({ id: str(s.id), name: str(s.name), provider: optStr(s.provider), section: optStr(s.section), status: optStr(s.status) })),
    modelUpdates: keep(arr(d.modelUpdates), baseItem),
    trendingSkills: keep(arr(d.trendingSkills), skillItem),
    articles: keep(arr(d.articles), articleItem),
    mcpIndex: arr(d.mcpIndex)
      .filter(isObj)
      .filter(m => str(m.id) && str(m.title))
      .map(m => ({
        id: str(m.id),
        type: optStr(m.type),
        title: str(m.title),
        url: optStr(m.url),
        publishedAt: optStr(m.publishedAt),
        category: optStr(m.category),
        provider: optStr(m.provider),
        summary: optStr(m.summary),
        score: numOrNull(m.score),
      })),
  }
}

/* ── Store (independent of live-playbooks.json; failures stay local) ── */

export interface Wave1State {
  feed: Wave1Feed | null
  loading: boolean
  error: string | null
}

let state: Wave1State = { feed: null, loading: true, error: null }
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

fetch(`${import.meta.env.BASE_URL}data/wave1-live-feed.json`)
  .then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json() as Promise<unknown>
  })
  .then(raw => {
    state = { feed: normalize(raw), loading: false, error: null }
    emit()
  })
  .catch(e => {
    state = { feed: null, loading: false, error: String(e) }
    emit()
  })

export function useWave1(): Wave1State {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
    () => state,
  )
}

/* ── Cross-component reveal bus (⌘K → scroll to / open a Wave-1 item) ── */

export type RevealKind = 'update' | 'skill' | 'article'
export interface RevealDetail {
  kind: RevealKind
  id: string
}
export const REVEAL_EVENT = 'runplay:reveal'

export function revealWave1(detail: RevealDetail) {
  window.dispatchEvent(new CustomEvent<RevealDetail>(REVEAL_EVENT, { detail }))
}

/** DOM id for a revealable row/card. */
export const domId = (kind: RevealKind, id: string) => `${kind}-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`

/**
 * Focus `pick()` once it is no longer inside an `inert` subtree (the page is
 * made inert while a dialog is open and released only after React commits).
 */
export function focusWhenInteractive(pick: () => HTMLElement | null, opts: FocusOptions = { preventScroll: true }): () => void {
  let id = 0
  let tries = 0
  const attempt = () => {
    const el = pick()
    if (el && !el.closest('[inert]')) {
      el.focus(opts)
      return
    }
    if (++tries < 12) id = requestAnimationFrame(attempt)
  }
  id = requestAnimationFrame(attempt)
  return () => cancelAnimationFrame(id)
}
