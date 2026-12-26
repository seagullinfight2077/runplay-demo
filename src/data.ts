import { useSyncExternalStore } from 'react'
import type { Lang, T } from './i18n'

/* ── Types ──────────────────────────────────────────────────── */

export type Source = 'GitHub' | 'Hacker News' | 'Hugging Face' | 'Dev.to' | 'Zenn'

export type Category =
  | 'Agents & Automation'
  | 'Coding & Dev'
  | 'Content & Media'
  | 'Productivity & Ops'
  | 'Research & Intelligence'

export interface RemixVariable {
  key: string
  label: Record<Lang, string>
  defaultValue: Record<Lang, string>
}

export interface LiveItem {
  id: string
  source: Source
  sourceRegion: string
  kind: string
  title: string
  originalDescription: string
  url: string
  author: string
  category: Category
  tags: string[]
  rawMetric: { label: string; value: number }
  extraMetrics: Record<string, number>
  publishedAt: string
  updatedAt: string
  fetchedAt: string
  heatScore: number
  title_i18n: { en: string | null; 'zh-tw': string | null; es: string | null }
  summary: { en: string | null; 'zh-tw': string | null; es: string | null }
  remixPrompt: { en: string | null; 'zh-tw': string | null; es: string | null }
  remixVariables: RemixVariable[]
  enrichmentStatus?: 'enriched' | 'pending'
}

export interface SourceInfo {
  name: string
  finalCount: number
}

export interface LiveData {
  generatedAt: string
  generatedAtTaipei: string
  sources: SourceInfo[]
  totalItems: number
  categoryCounts: Record<string, number>
  items: LiveItem[]
}

/* ── Constants ──────────────────────────────────────────────── */

export const sourceColors: Record<Source, string> = {
  GitHub: '#111111',
  'Hacker News': '#D95F02',
  'Hugging Face': '#CA8A04',
  'Dev.to': '#4F46E5',
  Zenn: '#0071E3',
}

export const sourceList: Source[] = ['GitHub', 'Hacker News', 'Hugging Face', 'Dev.to', 'Zenn']

export const categories: Category[] = [
  'Agents & Automation',
  'Coding & Dev',
  'Research & Intelligence',
  'Content & Media',
  'Productivity & Ops',
]

export const categoryI18n: Record<Category, T> = {
  'Agents & Automation': { en: 'Agents & Automation', 'zh-tw': '代理與自動化', es: 'Agentes y automatización' },
  'Coding & Dev': { en: 'Coding & Dev', 'zh-tw': '程式與開發', es: 'Código y desarrollo' },
  'Content & Media': { en: 'Content & Media', 'zh-tw': '內容與媒體', es: 'Contenido y medios' },
  'Productivity & Ops': { en: 'Productivity & Ops', 'zh-tw': '生產力與營運', es: 'Productividad y operaciones' },
  'Research & Intelligence': { en: 'Research & Intelligence', 'zh-tw': '研究與情報', es: 'Investigación e inteligencia' },
}

/* ── Helpers ─────────────────────────────────────────────────── */

export function localTitle(item: LiveItem, lang: Lang): string {
  return item.title_i18n[lang] ?? item.title_i18n.en ?? item.title
}

export function localSummary(item: LiveItem, lang: Lang): string {
  return item.summary[lang] ?? item.summary.en ?? item.originalDescription
}

export function formatMetric(item: LiveItem): string {
  const { label, value } = item.rawMetric
  if (label === 'stars') {
    if (value >= 1_000_000) return `★ ${(value / 1_000_000).toFixed(1)}M`
    if (value >= 1000) return `★ ${(value / 1000).toFixed(1)}k`
    return `★ ${value}`
  }
  const suffix = label === 'points' ? 'pts' : label
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M ${suffix}`
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k ${suffix}`
  return `${value} ${suffix}`
}

export function isValidUrl(url: string): boolean {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false
    if (!u.hostname) return false
    if (u.username || u.password) return false
    return true
  } catch {
    return false
  }
}

export function isEnriched(item: LiveItem): boolean {
  return item.remixVariables.length > 0
}

export const VAR_RE = /\{\{([^}]+)\}\}/g

export function fillPrompt(template: string, vars: Record<string, string>): string {
  return template.replace(VAR_RE, (_, key: string) => {
    if (!Object.hasOwn(vars, key)) return `{{${key}}}`
    const v = vars[key]
    return v && v.trim() ? v : `{{${key}}}`
  })
}

export function splitPrompt(template: string): string[] {
  return template.split(/(\{\{[^}]+\}\})/)
}

export function generatePendingPrompt(item: LiveItem, lang: Lang, goal: string): string {
  const title = localTitle(item, lang)
  const summary = localSummary(item, lang)
  const lines: string[] = [
    lang === 'zh-tw'
      ? `探索並分析「${title}」（來自 ${item.source}）。`
      : lang === 'es'
        ? `Explora y analiza "${title}" de ${item.source}.`
        : `Explore and analyze "${title}" from ${item.source}.`,
    '',
    lang === 'zh-tw' ? `來源：${item.url}` : lang === 'es' ? `Fuente: ${item.url}` : `Source: ${item.url}`,
  ]
  if (summary.trim()) {
    lines.push(
      lang === 'zh-tw' ? `說明：${summary}` : lang === 'es' ? `Descripción: ${summary}` : `Description: ${summary}`,
    )
  }
  if (goal.trim()) {
    lines.push('')
    lines.push(
      lang === 'zh-tw'
        ? `我的目標：${goal}`
        : lang === 'es'
          ? `Mi objetivo: ${goal}`
          : `My goal: ${goal}`,
    )
  }
  return lines.join('\n')
}

/* ── Real-data selections (deterministic, from live-playbooks.json) ── */

export function byHeat(items: LiveItem[]): LiveItem[] {
  return [...items].sort((a, b) => b.heatScore - a.heatScore || a.id.localeCompare(b.id))
}

/**
 * Global Top 6: the #1 highest-heat item from each source, topped up with the
 * highest-heat remaining items overall (the next global giants) until there are
 * 6 unique items, then sorted by heat descending.
 */
export function pickFeatured(items: LiveItem[], count = 6): LiveItem[] {
  const ranked = byHeat(items)
  const picked: LiveItem[] = []
  const seen = new Set<string>()
  for (const src of sourceList) {
    const top = ranked.find(i => i.source === src)
    if (top && !seen.has(top.id)) {
      picked.push(top)
      seen.add(top.id)
    }
  }
  for (const it of ranked) {
    if (picked.length >= count) break
    if (!seen.has(it.id)) {
      picked.push(it)
      seen.add(it.id)
    }
  }
  return byHeat(picked).slice(0, count)
}

/** Live Studio: the highest-heat enriched item from GitHub, Zenn and Dev.to (falling back to HN, then any). */
export function pickStudioItems(items: LiveItem[]): LiveItem[] {
  const ranked = byHeat(items).filter(i => isEnriched(i) && (i.remixPrompt.en || i.remixPrompt['zh-tw']))
  const out: LiveItem[] = []
  const take = (src: Source) => {
    const it = ranked.find(i => i.source === src && !out.includes(i))
    if (it) out.push(it)
    return !!it
  }
  take('GitHub')
  take('Zenn')
  if (!take('Dev.to')) take('Hacker News')
  for (const it of ranked) {
    if (out.length >= 3) break
    if (!out.includes(it)) out.push(it)
  }
  return out
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function formatDate(iso: string, locale: string, withTime = false): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      ...(withTime ? { hour: '2-digit', minute: '2-digit', timeZoneName: 'shortOffset' } : {}),
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, withTime ? 16 : 10)
  }
}

/* ── Data store (module-level fetch, no Provider needed) ───── */

interface DataState {
  data: LiveData | null
  loading: boolean
  error: string | null
}

let state: DataState = { data: null, loading: true, error: null }
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

fetch(`${import.meta.env.BASE_URL}data/live-playbooks.json`)
  .then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json() as Promise<LiveData>
  })
  .then(d => {
    state = { data: d, loading: false, error: null }
    emit()
  })
  .catch(e => {
    state = { data: null, loading: false, error: String(e) }
    emit()
  })

export function useLiveData(): DataState {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
    () => state,
  )
}
