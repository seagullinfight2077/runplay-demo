import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Search, X, CornerDownLeft } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import type { Lang } from '../i18n'
import {
  localTitle,
  localSummary,
  formatMetric,
} from '../data'
import type { LiveItem } from '../data'
import type { T } from '../i18n'
import type { RevealDetail, Wave1Feed } from '../wave1'
import { pick } from '../wave1'

const LANGS: Lang[] = ['en', 'zh-tw', 'es']

/** The Navbar ⌘K button is the palette's persistent trigger (and focus-return fallback). */
const searchTrigger = () => document.querySelector<HTMLElement>('[data-search-trigger]')

/**
 * Focus `pick()` once it is no longer inside an `inert` subtree. The page is made
 * inert while the palette / drawer is open and only released after React commits,
 * so retry for a few frames. Returns a cancel function.
 */
function focusWhenInteractive(pick: () => HTMLElement | null): () => void {
  let id = 0
  let tries = 0
  const attempt = () => {
    const el = pick()
    if (el && !el.closest('[inert]')) {
      el.focus({ preventScroll: true })
      return
    }
    if (++tries < 12) id = requestAnimationFrame(attempt)
  }
  id = requestAnimationFrame(attempt)
  return () => cancelAnimationFrame(id)
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[·•→:：,，、。.!?()「」"""''/\\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const isCJK = (s: string) => /[㐀-鿿豈-﫿]/.test(s)

function editDistanceAtMostOne(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue }
    if (++edits > 1) return false
    if (a.length > b.length) i++
    else if (b.length > a.length) j++
    else { i++; j++ }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

/** One searchable result: a playbook (opens the Drawer) or a Wave-1 item (reveal / reader). */
type Entry =
  | { kind: 'playbook'; key: string; item: LiveItem }
  | { kind: 'update' | 'skill' | 'article'; key: string; id: string; title: Record<Lang, string>; meta: string; sub: Record<Lang, string> }

interface Indexed {
  entry: Entry
  title: string
  hay: string
  words: string[]
}

const KIND_LABEL: Record<Entry['kind'], T> = {
  playbook: ui.island.kindPlaybook,
  update: ui.island.kindUpdate,
  skill: ui.island.kindSkill,
  article: ui.island.kindArticle,
}

const same = (v: string): Record<Lang, string> => ({ en: v, 'zh-tw': v, es: v })

function buildEntries(items: LiveItem[], feed: Wave1Feed | null): Entry[] {
  const out: Entry[] = items.map(item => ({ kind: 'playbook', key: `p:${item.id}`, item }))
  if (!feed) return out
  for (const a of feed.articles) {
    out.push({
      kind: 'article',
      key: `a:${a.id}`,
      id: a.id,
      title: { en: pick(a.title, 'en'), 'zh-tw': pick(a.title, 'zh-tw'), es: pick(a.title, 'es') },
      meta: a.recipe.aiModel,
      sub: { en: pick(a.summary, 'en'), 'zh-tw': pick(a.summary, 'zh-tw'), es: pick(a.summary, 'es') },
    })
  }
  for (const u of feed.modelUpdates) {
    out.push({ kind: 'update', key: `u:${u.id}`, id: u.id, title: same(u.title), meta: u.provider, sub: same(u.summary || u.source?.name || '') })
  }
  for (const k of feed.trendingSkills) {
    out.push({ kind: 'skill', key: `s:${k.id}`, id: k.id, title: same(k.title), meta: k.source?.name ?? k.platform, sub: same(k.summary || '') })
  }
  return out
}

function buildIndex(entries: Entry[]): Indexed[] {
  return entries.map(entry => {
    if (entry.kind === 'playbook') {
      const item = entry.item
      const titles = LANGS.map(l => item.title_i18n[l] ?? '').join(' ') + ' ' + item.title
      const summaries = LANGS.map(l => item.summary[l] ?? '').join(' ')
      const title = norm(titles)
      const hay = norm(
        [titles, summaries, item.source, item.category, item.author, item.tags.join(' ')].join(' '),
      )
      return { entry, title, hay, words: Array.from(new Set(hay.split(' '))) }
    }
    const titles = Array.from(new Set(LANGS.map(l => entry.title[l]))).join(' ')
    const subs = Array.from(new Set(LANGS.map(l => entry.sub[l]))).join(' ')
    const title = norm(titles)
    const hay = norm([titles, subs, entry.meta, entry.kind].join(' '))
    return { entry, title, hay, words: Array.from(new Set(hay.split(' '))) }
  })
}

function scoreToken(it: Indexed, tok: string): number {
  if (it.title.includes(tok)) return 4
  if (it.hay.includes(tok)) return 3
  if (isCJK(tok)) {
    const chars = Array.from(new Set(Array.from(tok)))
    const hits = chars.filter(c => it.hay.includes(c)).length
    const ratio = hits / chars.length
    return ratio >= 0.6 ? 2 * ratio : 0
  }
  if (tok.length >= 4) {
    for (const w of it.words) {
      if (
        editDistanceAtMostOne(tok, w) ||
        (w.length > tok.length && editDistanceAtMostOne(tok, w.slice(0, tok.length))) ||
        (w.length > tok.length + 1 && editDistanceAtMostOne(tok, w.slice(0, tok.length + 1)))
      ) {
        return 1.5
      }
    }
  }
  return 0
}

function searchEntries(index: Indexed[], query: string): Entry[] {
  const toks = norm(query).split(' ').filter(Boolean)
  if (toks.length === 0) return index.map(i => i.entry)
  return index
    .map(it => {
      let total = 0
      for (const t of toks) {
        const s = scoreToken(it, t)
        if (s === 0) return null
        total += s
      }
      return { entry: it.entry, total }
    })
    .filter((r): r is { entry: Entry; total: number } => r !== null)
    .sort((a, b) => b.total - a.total)
    .map(r => r.entry)
}

export function CommandIsland({
  items,
  feed,
  hidden,
  onSelect,
  onSelectWave1,
  onOpenChange,
}: {
  items: LiveItem[]
  feed: Wave1Feed | null
  hidden: boolean
  onSelect: (item: LiveItem) => void
  onSelectWave1: (detail: RevealDetail) => void
  onOpenChange: (open: boolean) => void
}) {
  const { lang } = useLang()
  const reduce = useReducedMotion()
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const entries = useMemo(() => buildEntries(items, feed), [items, feed])
  const index = useMemo(() => buildIndex(entries), [entries])

  const results = useMemo(() => searchEntries(index, query), [index, query])

  const active = Math.min(activeIdx, Math.max(results.length - 1, 0))

  const returnFocus = useRef<HTMLElement | null>(null)

  const openIsland = useCallback(() => {
    const el = document.activeElement
    returnFocus.current = el instanceof HTMLElement && el !== document.body ? el : null
    setQuery('')
    setActiveIdx(0)
    setOpen(true)
  }, [])

  const close = useCallback((restoreFocus = true) => {
    setOpen(false)
    const target = returnFocus.current
    returnFocus.current = null
    if (restoreFocus) {
      focusWhenInteractive(() => (target && target.isConnected ? target : searchTrigger()))
    }
  }, [])

  useEffect(() => {
    onOpenChange(open)
  }, [open, onOpenChange])

  const restoreAfterDrawer = useRef(false)
  const afterDrawerFocus = useRef<HTMLElement | null>(null)
  const choose = (entry: Entry) => {
    if (entry.kind === 'playbook' || entry.kind === 'article') {
      // Opens a dialog (Drawer / Reader): restore focus once it closes.
      restoreAfterDrawer.current = true
      afterDrawerFocus.current = returnFocus.current
      close(false)
      if (entry.kind === 'playbook') onSelect(entry.item)
      else onSelectWave1({ kind: 'article', id: entry.id })
      return
    }
    // Updates / skills: the target row receives focus after scrolling into view.
    returnFocus.current = null
    close(false)
    onSelectWave1({ kind: entry.kind, id: entry.id })
  }

  useEffect(() => {
    if (hidden || !restoreAfterDrawer.current) return
    restoreAfterDrawer.current = false
    const target = afterDrawerFocus.current
    afterDrawerFocus.current = null
    return focusWhenInteractive(() => (target && target.isConnected ? target : searchTrigger()))
  }, [hidden])

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        if (e.isComposing || e.keyCode === 229) return
        if (hidden) return
        if (e.repeat) { e.preventDefault(); return }
        e.preventDefault()
        if (open) close()
        else openIsland()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hidden, open, close, openIsland])

  useEffect(() => {
    if (!open) return
    const id = requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(id)
  }, [open])

  useEffect(() => {
    if (hidden && open) setOpen(false)
  }, [hidden, open])

  useEffect(() => {
    const handler = () => { if (!hidden) openIsland() }
    window.addEventListener('runplay:search', handler)
    return () => window.removeEventListener('runplay:search', handler)
  }, [hidden, openIsland])

  // Position + size the palette from the *visual* viewport so it never slides under
  // the on-screen keyboard: top offset and max height share one source of truth.
  const [vv, setVv] = useState<{ top: number; maxH: number } | null>(null)
  useEffect(() => {
    const view = window.visualViewport
    if (!open || !view) { setVv(null); return }
    const update = () => {
      const gap = Math.min(Math.max(view.height * 0.12, 16), 96)
      setVv({
        top: view.offsetTop + gap,
        maxH: Math.max(0, Math.min(view.height - gap - 16, 560)),
      })
    }
    update()
    view.addEventListener('resize', update)
    view.addEventListener('scroll', update)
    return () => {
      view.removeEventListener('resize', update)
      view.removeEventListener('scroll', update)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const onPanelKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return
      e.preventDefault()
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab' || !panelRef.current) return
    const nodes = panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')
    if (!nodes || nodes.length === 0) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (results.length) setActiveIdx((active + 1) % results.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (results.length) setActiveIdx((active - 1 + results.length) % results.length)
    } else if (e.key === 'Home' && results.length) {
      e.preventDefault()
      setActiveIdx(0)
    } else if (e.key === 'End' && results.length) {
      e.preventDefault()
      setActiveIdx(results.length - 1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const pick = results[active]
      if (pick) choose(pick)
    }
  }

  const listId = `${uid}-list`
  const optId = (i: number) => `${uid}-opt-${i}`

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="palette-dim"
          aria-hidden="true"
          className="fixed inset-0 z-[55] bg-[rgba(15,15,17,0.14)] backdrop-blur-[3px] dark:bg-black/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => close()}
        />
      )}
      {open && (
        <motion.div
          key="palette-wrap"
          className="pointer-events-none fixed inset-x-0 top-0 z-[56] flex justify-center px-4"
          style={{ paddingTop: vv ? `${vv.top}px` : 'max(12vh, 72px)' }}
          // The wrapper is the AnimatePresence child: it must be a motion component with
          // its own exit so presence waits for the panel's exit animation below.
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 1 }}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={tx(ui.island.dialogLabel, lang)}
            onKeyDown={onPanelKeyDown}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.985, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="surface-stage pointer-events-auto flex w-full max-w-[600px] flex-col overflow-hidden rounded-[22px] bg-card/95 backdrop-blur-xl backdrop-saturate-150"
            style={{ maxHeight: vv ? `${vv.maxH}px` : 'min(72vh, 560px)' }}
          >
            {/* Search */}
            <div className="flex items-center gap-2 border-b border-line/[0.06] px-4 py-2">
              <Search size={17} className="shrink-0 text-quiet" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-label={tx(ui.island.searchLabel, lang)}
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={results.length ? optId(active) : undefined}
                value={query}
                placeholder={tx(ui.island.placeholder, lang).replace('{n}', String(entries.length))}
                spellCheck={false}
                autoComplete="off"
                onChange={e => {
                  setQuery(e.target.value)
                  setActiveIdx(0)
                }}
                onKeyDown={onInputKeyDown}
                className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-meta md:text-[15px]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setActiveIdx(0)
                    inputRef.current?.focus()
                  }}
                  aria-label={tx(ui.island.clear, lang)}
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-studio hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
              <kbd className="hidden shrink-0 rounded-md border border-line/[0.08] px-2 py-1 font-mono leading-none text-[11px] text-meta sm:inline-block" aria-hidden="true">
                esc
              </kbd>
            </div>

            {/* Results */}
            <div className="flex items-center justify-between px-4 pt-3 pb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-meta">
              <span id={`${listId}-label`}>{tx(ui.island.results, lang)}</span>
              <span aria-live="polite" className="font-mono tabular-nums normal-case tracking-normal">
                {tx(ui.island.count, lang).replace('{n}', String(results.length))}
              </span>
            </div>
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-labelledby={`${listId}-label`}
              className="soft-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2"
            >
              {results.length === 0 && (
                <li role="presentation" className="px-3 py-6 text-center text-[14px] text-ink-2">
                  {tx(ui.island.noResults, lang)}
                </li>
              )}
              {results.map((entry, i) => {
                const sel = i === active
                const title = entry.kind === 'playbook' ? localTitle(entry.item, lang) : entry.title[lang]
                const meta = entry.kind === 'playbook' ? entry.item.source : entry.meta
                const metric = entry.kind === 'playbook' ? formatMetric(entry.item) : null
                const sub = entry.kind === 'playbook' ? localSummary(entry.item, lang) : entry.sub[lang]
                return (
                  <li
                    key={entry.key}
                    id={optId(i)}
                    data-idx={i}
                    role="option"
                    aria-selected={sel}
                    onPointerMove={() => i !== active && setActiveIdx(i)}
                    onClick={() => choose(entry)}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 transition-colors ${
                      sel ? 'bg-studio shadow-[inset_0_0_0_1px_var(--border-hairline)]' : ''
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 items-center gap-2">
                        {entry.kind !== 'playbook' && (
                          <span className="shrink-0 rounded-full border border-line/[0.10] px-2 py-1 text-[10px] leading-none font-semibold uppercase tracking-[0.06em] text-ink-2">
                            {tx(KIND_LABEL[entry.kind], lang)}
                          </span>
                        )}
                        <span className="block min-w-0 truncate text-[14px] font-semibold text-ink">{title}</span>
                      </span>
                      <span className="mt-1 flex items-center gap-2 text-[12px] text-ink-2">
                        <span className="shrink-0 text-[10.5px] font-medium uppercase tracking-[0.06em] text-meta">{meta}</span>
                        {metric && <span className="shrink-0 font-mono tabular-nums">{metric}</span>}
                        <span className="min-w-0 truncate">{sub}</span>
                      </span>
                    </span>
                    <CornerDownLeft
                      size={15}
                      className={`shrink-0 text-quiet transition-opacity ${sel ? 'opacity-100' : 'opacity-0'}`}
                      aria-hidden="true"
                    />
                  </li>
                )
              })}
            </ul>

            {/* Hints */}
            <div className="hidden items-center gap-4 border-t border-line/[0.06] px-4 py-2 text-[11.5px] text-meta sm:flex" aria-hidden="true">
              <span>
                <kbd className="font-mono">↑↓</kbd> {tx(ui.island.hintNavigate, lang)}
              </span>
              <span>
                <kbd className="font-mono">↵</kbd> {tx(ui.island.hintOpen, lang)}
              </span>
              <span>
                <kbd className="font-mono">esc</kbd> {tx(ui.island.hintClose, lang)}
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
