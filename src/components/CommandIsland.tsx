import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Sparkles, Search, X, CornerDownLeft, Clock } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import type { Lang, T } from '../i18n'
import { exhibits, categoryMap, searchTags } from '../data'
import type { Exhibit } from '../data'

const LANGS: Lang[] = ['en', 'zh-tw', 'es']
const ISLAND_SPRING = { type: 'spring' as const, stiffness: 380, damping: 32, mass: 0.8 }

/* ── Fuzzy matching across EN / ZH-TW / ES ─────────────────────── */

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[·•→:：,，、。.!?()「」"“”'’/\\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const isCJK = (s: string) => /[㐀-鿿豈-﫿]/.test(s)

function editDistanceAtMostOne(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++
      j++
      continue
    }
    if (++edits > 1) return false
    if (a.length > b.length) i++
    else if (b.length > a.length) j++
    else {
      i++
      j++
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

interface Indexed {
  exhibit: Exhibit
  title: string
  hay: string
  words: string[]
}

const all = (t: T) => LANGS.map(l => t[l]).join(' ')

const index: Indexed[] = exhibits.map(e => {
  const title = norm(`${all(e.title)} ${all(e.tabTitle)}`)
  const hay = norm(
    [
      all(e.title),
      all(e.tabTitle),
      all(e.summary),
      all(e.timeSaved),
      all(e.difficulty),
      all(categoryMap[e.category]),
      e.tools,
      ...e.steps.map(all),
      searchTags[e.id] ? all(searchTags[e.id]) : '',
    ].join(' '),
  )
  return { exhibit: e, title, hay, words: Array.from(new Set(hay.split(' '))) }
})

function scoreToken(it: Indexed, tok: string): number {
  if (it.title.includes(tok)) return 4
  if (it.hay.includes(tok)) return 3
  if (isCJK(tok)) {
    // Character-overlap fallback for Chinese phrasing (e.g. 「整理帳單」 vs 「帳單整理」)
    const chars = Array.from(new Set(Array.from(tok)))
    const hits = chars.filter(c => it.hay.includes(c)).length
    const ratio = hits / chars.length
    return ratio >= 0.6 ? 2 * ratio : 0
  }
  if (tok.length >= 4) {
    // Typo tolerance: whole word or word prefix within one edit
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

function search(query: string): Exhibit[] {
  const toks = norm(query).split(' ').filter(Boolean)
  if (toks.length === 0) return exhibits
  return index
    .map(it => {
      let total = 0
      for (const t of toks) {
        const s = scoreToken(it, t)
        if (s === 0) return null
        total += s
      }
      return { e: it.exhibit, total }
    })
    .filter((r): r is { e: Exhibit; total: number } => r !== null)
    .sort((a, b) => b.total - a.total)
    .map(r => r.e)
}

/* ── Component ──────────────────────────────────────────────────── */

export function CommandIsland({
  hidden,
  onSelect,
  onOpenChange,
}: {
  /** True while the Drawer is present (incl. its exit animation). */
  hidden: boolean
  onSelect: (e: Exhibit) => void
  /** Lets App share its scroll lock + background inert management. */
  onOpenChange: (open: boolean) => void
}) {
  const { lang } = useLang()
  const reduce = useReducedMotion()
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [chip, setChip] = useState<number | null>(null)
  const [activeIdx, setActiveIdx] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [isMac] = useState(() => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform))

  const results = useMemo(() => {
    if (chip !== null && !query.trim()) {
      const ids = ui.island.chips[chip].ids
      return ids.map(id => exhibits.find(e => e.id === id)).filter((e): e is Exhibit => !!e)
    }
    return search(query)
  }, [query, chip])

  const active = Math.min(activeIdx, Math.max(results.length - 1, 0))

  // Element focused before the island opened; restored on close.
  const returnFocus = useRef<HTMLElement | null>(null)

  const openIsland = useCallback(() => {
    const el = document.activeElement
    returnFocus.current = el instanceof HTMLElement && el !== document.body ? el : null
    setQuery('')
    setChip(null)
    setActiveIdx(0)
    setOpen(true)
  }, [])

  const close = useCallback((restoreFocus = true) => {
    setOpen(false)
    const target = returnFocus.current
    returnFocus.current = null
    // rAF: wait for App to drop `inert` from the page before moving focus back.
    if (restoreFocus) {
      requestAnimationFrame(() => {
        const el = target && target.isConnected ? target : triggerRef.current
        el?.focus({ preventScroll: true })
      })
    }
  }, [])

  // Share open state with App (scroll lock + inert background)
  useEffect(() => {
    onOpenChange(open)
  }, [open, onOpenChange])

  // After a pick opens the Drawer, return focus to the pill once the Drawer closes.
  // `hidden` stays true until the Drawer's exit animation completes, so this never races it.
  const restoreAfterDrawer = useRef(false)
  const afterDrawerFocus = useRef<HTMLElement | null>(null)
  const choose = (e: Exhibit) => {
    restoreAfterDrawer.current = true
    afterDrawerFocus.current = returnFocus.current
    close(false)
    onSelect(e)
  }

  useEffect(() => {
    if (hidden || !restoreAfterDrawer.current) return
    restoreAfterDrawer.current = false
    const target = afterDrawerFocus.current
    afterDrawerFocus.current = null
    const id = requestAnimationFrame(() => {
      const el = target && target.isConnected ? target : triggerRef.current
      el?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(id)
  }, [hidden])

  // Global ⌘K / Ctrl+K
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        if (e.isComposing || e.keyCode === 229) return
        if (hidden) return
        if (e.repeat) {
          e.preventDefault()
          return
        }
        e.preventDefault()
        if (open) close()
        else openIsland()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hidden, open, close, openIsland])

  // Auto-focus the search field once the island has opened
  useEffect(() => {
    if (!open) return
    const id = requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(id)
  }, [open])

  // Close if the Drawer opens underneath
  useEffect(() => {
    if (hidden && open) setOpen(false)
  }, [hidden, open])

  // Mobile keyboards: track the visual viewport so the panel sits above the keyboard
  const [vv, setVv] = useState<{ inset: number; maxH: number } | null>(null)
  useEffect(() => {
    const view = window.visualViewport
    if (!open || !view) {
      setVv(null)
      return
    }
    const update = () => {
      const inset = Math.max(0, window.innerHeight - (view.height + view.offsetTop))
      setVv({ inset, maxH: Math.max(220, view.height - 40) })
    }
    update()
    view.addEventListener('resize', update)
    view.addEventListener('scroll', update)
    return () => {
      view.removeEventListener('resize', update)
      view.removeEventListener('scroll', update)
    }
  }, [open])

  // Keep the active option in view
  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const onPanelKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return // IME candidate cancel, not a close
      e.preventDefault()
      e.stopPropagation()
      close()
      return
    }
    if (e.key === 'Tab') {
      // Focus trap
      const nodes = panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')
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
  const kbd = isMac ? '⌘K' : 'Ctrl K'

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="island-dim"
            aria-hidden="true"
            className="fixed inset-0 z-[55] bg-[rgba(29,29,31,0.16)] backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => close()}
          />
        )}
      </AnimatePresence>

      <motion.div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[56] flex justify-center px-4 pb-[calc(20px+env(safe-area-inset-bottom))]"
        style={open && vv ? { bottom: vv.inset } : undefined}
        initial={false}
        animate={hidden ? { opacity: 0, y: 24 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        aria-hidden={hidden || undefined}
        inert={hidden || undefined}
      >
        <motion.div
          ref={panelRef}
          layout={!reduce}
          transition={ISLAND_SPRING}
          role={open ? 'dialog' : undefined}
          aria-modal={open || undefined}
          aria-label={open ? tx(ui.island.dialogLabel, lang) : undefined}
          onKeyDown={open ? onPanelKeyDown : undefined}
          style={{ borderRadius: open ? 26 : 999 }}
          className={`pointer-events-auto overflow-hidden border border-black/[0.08] bg-white/85 shadow-[0_18px_50px_-18px_rgba(29,29,31,0.35),0_2px_6px_rgba(0,0,0,0.05)] backdrop-blur-xl backdrop-saturate-150 ${
            open ? 'w-full max-w-[600px]' : 'w-auto max-w-full'
          }`}
        >
          {!open ? (
            <motion.button
              layout={!reduce ? 'position' : false}
              ref={triggerRef}
              type="button"
              onClick={openIsland}
              aria-label={tx(ui.island.open, lang)}
              aria-haspopup="dialog"
              aria-keyshortcuts="Meta+K Control+K"
              className="flex min-h-[48px] max-w-full cursor-pointer items-center gap-2.5 py-2 pr-2 pl-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent via-[#6366F1] to-[#06B6D4] text-white">
                <Sparkles size={13} className={reduce ? '' : 'animate-pulse'} aria-hidden="true" />
              </span>
              <span className="min-w-0 truncate text-[14px] font-medium text-ink-2">{tx(ui.island.prompt, lang)}</span>
              <kbd className="hidden shrink-0 rounded-md border border-black/[0.1] bg-white px-1.5 py-0.5 font-mono text-[11.5px] font-medium text-ink-2 sm:inline-block">
                {kbd}
              </kbd>
            </motion.button>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.18, delay: reduce ? 0 : 0.06 }}
              className="flex max-h-[min(72vh,560px)] flex-col"
              style={vv ? { maxHeight: `min(${vv.maxH}px, 72vh, 560px)` } : undefined}
            >
              {/* Search */}
              <div className="flex items-center gap-2 border-b border-black/[0.06] px-4 py-2">
                <Search size={17} className="shrink-0 text-ink-2" aria-hidden="true" />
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
                  placeholder={tx(ui.island.placeholder, lang)}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={e => {
                    setQuery(e.target.value)
                    setChip(null)
                    setActiveIdx(0)
                  }}
                  onKeyDown={onInputKeyDown}
                  className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-2 md:text-[15px]"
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
              </div>

              {/* Intent chips (collapsed once the user types, so results stay visible above the keyboard) */}
              {!query.trim() && (
                <div role="group" aria-label={tx(ui.island.intents, lang)} className="flex flex-wrap gap-2 px-4 pt-3">
                  {ui.island.chips.map((c, i) => {
                    const on = chip === i && !query.trim()
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          setQuery('')
                          setChip(on ? null : i)
                          setActiveIdx(0)
                          inputRef.current?.focus()
                        }}
                        className={`min-h-11 cursor-pointer rounded-full border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                          on
                            ? 'border-[rgba(0,113,227,0.35)] bg-[rgba(0,113,227,0.08)] text-accent-ink'
                            : 'border-black/[0.08] bg-white text-ink hover:bg-studio'
                        }`}
                      >
                        {tx(c.label, lang)}
                      </button>
                    )
                  })}
                </div>
              )}

              {/* Results */}
              <div className="flex items-center justify-between px-4 pt-3 pb-1.5 text-[12px] font-medium text-ink-2">
                <span id={`${listId}-label`}>{tx(ui.island.results, lang)}</span>
                <span aria-live="polite" className="tabular-nums">
                  {tx(ui.island.count, lang).replace('{n}', String(results.length))}
                </span>
              </div>
              <ul
                ref={listRef}
                id={listId}
                role="listbox"
                aria-labelledby={`${listId}-label`}
                data-lenis-prevent
                className="soft-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2"
              >
                {results.length === 0 && (
                  <li role="presentation" className="px-3 py-6 text-center text-[14px] text-ink-2">
                    {tx(ui.island.noResults, lang)}
                  </li>
                )}
                {results.map((e, i) => {
                  const sel = i === active
                  return (
                    <li
                      key={e.id}
                      id={optId(i)}
                      data-idx={i}
                      role="option"
                      aria-selected={sel}
                      onPointerMove={() => i !== active && setActiveIdx(i)}
                      onClick={() => choose(e)}
                      className={`flex cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors ${
                        sel ? 'bg-studio ring-1 ring-[rgba(0,113,227,0.22)]' : ''
                      }`}
                    >
                      <img
                        src={e.cover}
                        alt=""
                        width={64}
                        height={40}
                        loading="lazy"
                        decoding="async"
                        className="h-10 w-16 shrink-0 rounded-lg object-cover ring-1 ring-black/[0.05]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-ink">{tx(e.title, lang)}</span>
                        <span className="mt-0.5 flex items-center gap-2 text-[12px] text-ink-2">
                          <span className="inline-flex shrink-0 items-center gap-1 text-accent-ink">
                            <Clock size={11} aria-hidden="true" />
                            {tx(e.timeSaved, lang)}
                          </span>
                          <span className="min-w-0 truncate">{e.tools}</span>
                        </span>
                      </span>
                      <CornerDownLeft
                        size={15}
                        className={`shrink-0 text-ink-2 transition-opacity ${sel ? 'opacity-100' : 'opacity-0'}`}
                        aria-hidden="true"
                      />
                    </li>
                  )
                })}
              </ul>

              {/* Hints */}
              <div className="hidden items-center gap-4 border-t border-black/[0.06] px-4 py-2 text-[11.5px] text-ink-2 sm:flex" aria-hidden="true">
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
          )}
        </motion.div>
      </motion.div>
    </>
  )
}
