import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { clearBlackHolePrepaint, useTheme } from '../theme'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { publishRs } from '../bhReadout'
import { useFinaleScrollFallback } from '../bhFinaleFallback'

/**
 * "Into the Horizon" — fixed, full-viewport, scroll-scrubbed black hole descent
 * (96 frames). Night mode only: in Day mode nothing is mounted, so no frame is
 * ever requested and every listener / rAF / Image is released on the switch.
 *
 * Engine:
 * - DPR-aware canvas (≤ 2x) sized from its own content box (ResizeObserver), so
 *   iOS toolbar moves never stretch it; object-fit: cover math.
 * - First paint: index.html (Night only) preloads the poster and paints it on
 *   <html> before any JS; once mounted, .bh-stage's CSS poster takes over; the canvas stays hidden until its first
 *   real draw, so there is never a blank/black flash (cold load, Night re-entry,
 *   reduced-motion toggles, data-loading screens).
 * - desktop/ (≥ 768px, 16:9) or mobile/ (< 768px, 9:16) frame sets. Crossing the
 *   breakpoint freezes the outgoing set (loader stopped, trimmed to the frame on
 *   screen plus a ±OUTGOING_KEEP neighbourhood) and keeps drawing it until the
 *   incoming set has a decoded sequence frame near the current position (or,
 *   once its window has finished loading, its nearest decoded frame). A poster-
 *   only incoming set replaces the outgoing one only if that has nothing to
 *   show. A completely failed incoming set is dropped and retried a bounded
 *   number of times; the outgoing set loads normally while a retry is pending.
 * - Bounded memory: only frames within DECODE_AHEAD of the scroll target,
 *   DECODE_KEEP of the interpolated position, PATH_LEAD ahead of it, and the
 *   next CATCHUP_MAX not-yet-shown frames past the drawn one are held decoded,
 *   with a hard per-set cap (MAX_DECODED) on top; farther frames are released
 *   (bitmap dropped) but stay in the HTTP cache. Load order is recomputed on
 *   every pump: frames along the path from the displayed position toward the
 *   target first (with reserved slots), then the destination window, then a
 *   compressed-only fetch() prefetch of the rest (≤ PREFETCH_MAX slots, skipped
 *   under Save-Data); a decode that finds every slot busy aborts the least
 *   relevant prefetch. Drawing is direction-aware: on a jump the last frame is
 *   held until an in-between frame arrives, so the drawn index is monotonic —
 *   never ahead of the position and back. Terminal load failures re-evaluate
 *   the drawn frame (also while the loop is parked), so once nothing in between
 *   can arrive the nearest decoded frame is shown. Cold set → nearest decoded
 *   frame → poster; never blank.
 * - Inertial, frame-rate independent damping with the manifest formula
 *   current += (target - current) * (1 - (1 - lerp)^(dt * 60)); lerp follows
 *   the 5 manifest beats, smoothly blended across stage boundaries. Programmatic
 *   scrolls before any user input (scroll restoration, hash links) snap instead
 *   of sweeping from frame 1.
 * - The rAF loop only runs while moving: it parks once settled and while the
 *   tab is hidden, so idle CPU/GPU is ~0. Passive listeners only.
 * - prefers-reduced-motion: static first frame, no scrubbing, no rAF loop, HUD
 *   pinned at 0.00. Page-height-only changes (no scrollY change) shift the
 *   position with the target instead of gliding.
 */

const FRAME_COUNT = 96
const CONCURRENCY = 5
const SETTLE = 0.0005
const MAX_DT = 0.1
/** Width (in progress units) over which lerp blends between adjacent beats. */
const BLEND = 0.04
const BREAKPOINT = '(min-width: 768px)'
/**
 * Decoded-frame window: ±DECODE_AHEAD around the scroll target (11 → frames
 * 1–12 eagerly decoded at the top), ±DECODE_KEEP around the interpolated
 * position, and PATH_LEAD frames ahead of it in the direction of travel.
 */
const DECODE_AHEAD = 11
const DECODE_KEEP = 4
const PATH_LEAD = 8
/** Not-yet-shown frames just past the drawn one kept while the display catches up. */
const CATCHUP_MAX = 6
/** Hard cap on decoded frames held per set (whatever the windows above add up to). */
const MAX_DECODED: Record<'desktop' | 'mobile', number> = { desktop: 36, mobile: 30 }
/** Outgoing set during a breakpoint crossing: frames kept around the one on screen. */
const OUTGOING_KEEP = 2
/** Background compressed prefetches never take more than this many request slots. */
const PREFETCH_MAX = 2
/** Request slots kept free for path frames while travelling (destination window + prefetch share the rest). */
const PATH_RESERVE = 2
/** Attempts per frame before it is skipped (nearest-frame fallback covers it). */
const MAX_TRIES = 2
/** Bounded retries for an incoming (post-breakpoint) set that failed entirely. */
const MAX_SET_RETRIES = 2
const SET_RETRY_MS = 1500

type SetKey = 'desktop' | 'mobile'
interface Beat { start: number; end: number; lerp: number }

/** Mirrors public/art/blackhole-scroll/manifest.json → beats[].dampingHint.lerp. */
const FALLBACK_BEATS: Beat[] = [
  { start: 0, end: 0.122, lerp: 0.12 },
  { start: 0.122, end: 0.3171, lerp: 0.045 },
  { start: 0.3171, end: 0.5854, lerp: 0.055 },
  { start: 0.5854, end: 0.8537, lerp: 0.05 },
  { start: 0.8537, end: 1, lerp: 0.09 },
]

const ROOT = `${import.meta.env.BASE_URL}art/blackhole-scroll/`
const frameUrl = (set: SetKey, i: number) => `${ROOT}${set}/frame-${String(i + 1).padStart(3, '0')}.webp`
const posterUrl = (set: SetKey) => `${ROOT}poster-${set}.webp`

/** CSS poster underlay (same URLs index.html preloads), media-switched in index.css. */
const STAGE_STYLE = {
  '--bh-poster-desktop': `url("${posterUrl('desktop')}")`,
  '--bh-poster-mobile': `url("${posterUrl('mobile')}")`,
} as CSSProperties

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smoothstep = (t: number) => t * t * (3 - 2 * t)

function parseBeats(json: unknown): Beat[] | null {
  const raw = (json as { beats?: unknown })?.beats
  if (!Array.isArray(raw) || raw.length === 0) return null
  const beats: Beat[] = []
  for (const b of raw) {
    const start = Number(b?.progressStart)
    const end = Number(b?.progressEnd)
    const lerp = Number(b?.dampingHint?.lerp)
    if (![start, end, lerp].every(Number.isFinite) || lerp <= 0 || lerp >= 1 || end <= start) return null
    beats.push({ start, end, lerp })
  }
  return beats.sort((a, b) => a.start - b.start)
}

/**
 * Lerp at a given progress: beat 0's value plus every stage step, each step
 * smoothed over a BLEND-wide window centred on its boundary — continuous, so
 * damping never jumps.
 */
function lerpAt(beats: Beat[], p: number): number {
  let v = beats[0].lerp
  for (let k = 0; k < beats.length - 1; k++) {
    const edge = beats[k].end
    const t = smoothstep(clamp01((p - (edge - BLEND / 2)) / BLEND))
    if (t === 0) break
    v += (beats[k + 1].lerp - beats[k].lerp) * t
  }
  return v
}

function readProgress(): number {
  const doc = document.documentElement
  const max = doc.scrollHeight - window.innerHeight
  return max > 0 ? clamp01(window.scrollY / max) : 0
}

/**
 * Loads an image. With `decode`, resolves after img.decode() (bitmap ready to
 * draw without jank); without it, resolves on load (compressed bytes cached,
 * nothing forced into decoded memory).
 */
function loadImage(
  url: string,
  decode: boolean,
  onReady: (img: HTMLImageElement) => void,
  onFail?: () => void,
): HTMLImageElement {
  const img = new Image()
  img.decoding = 'async'
  let done = false
  const finish = () => {
    if (done) return
    done = true
    if (img.naturalWidth) onReady(img)
    else onFail?.()
  }
  const fail = () => {
    if (done) return
    done = true
    onFail?.()
  }
  img.onload = () => {
    // A rejected decode is a failure (retry path), never a usable frame.
    if (decode && typeof img.decode === 'function') img.decode().then(finish, fail)
    else finish()
  }
  img.onerror = fail
  img.src = url
  return img
}

function release(img: HTMLImageElement | null | undefined) {
  if (!img) return
  img.onload = null
  img.onerror = null
  // Drops the decoded bitmap and silences callbacks; the network request itself
  // is not guaranteed to abort (prefetches use fetch() + AbortController for that).
  img.removeAttribute('src')
}

interface FrameSet {
  key: SetKey
  /** Decoded frames currently held (bounded window). */
  frames: (HTMLImageElement | null)[]
  /** In-flight decode request per frame. */
  loading: (HTMLImageElement | null)[]
  /** In-flight compressed-only prefetch per frame (abortable). */
  prefetching: (AbortController | null)[]
  /** Compressed bytes in the HTTP cache, or a prefetch already attempted. */
  fetched: boolean[]
  tries: number[]
  /** Decode + prefetch requests in flight. */
  inFlight: number
  prefetchInFlight: number
  posterReq: HTMLImageElement | null
  poster: HTMLImageElement | null
  posterFailed: boolean
  /** Outgoing set during a breakpoint crossing: draws, but starts no new loads. */
  frozen: boolean
  dead: boolean
}

export function BlackHoleHorizonCanvas() {
  const { theme } = useTheme()
  if (theme !== 'dark') return null
  return <HorizonEngine />
}

function HorizonEngine() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const hudValueRef = useRef<HTMLSpanElement>(null)
  const hudUnitRef = useRef<HTMLSpanElement>(null)
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)')

  // .bh-stage (same poster, same cover geometry) now covers the viewport: drop the pre-JS one.
  useEffect(() => clearBlackHolePrepaint(), [])

  // Phones without CSS scroll timelines: drive the finale framing from JS (CSS-only otherwise).
  useFinaleScrollFallback(reduce)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !ctx) return

    let beats = FALLBACK_BEATS
    let target = readProgress()
    let current = reduce ? 0 : target
    let raf = 0
    let last = 0
    let drawn: HTMLImageElement | null = null
    let drawnIndex = -1
    let dirty = true
    let hudText = ''
    let disposed = false
    let lastTi = -1
    let lastCi = -1
    let retryTimer = 0
    let setRetries = 0
    // Programmatic scrolls before any user input (scroll restoration after the
    // data-driven page grows, hash links) snap rather than sweep from frame 1.
    let userInput = false
    let snapUntil = Number.POSITIVE_INFINITY

    const mq = window.matchMedia(BREAKPOINT)
    const wantKey = (): SetKey => (mq.matches ? 'desktop' : 'mobile')

    const frameIndex = () => Math.round(clamp01(current) * (FRAME_COUNT - 1))
    const targetIndex = () => (reduce ? 0 : Math.round(clamp01(target) * (FRAME_COUNT - 1)))
    /** Direction of travel of the interpolated position: 1 forward, -1 backward, 0 settled. */
    const travelDir = () => {
      const ti = targetIndex()
      const ci = frameIndex()
      return ti > ci ? 1 : ti < ci ? -1 : 0
    }
    /** Is `i` within the next PATH_LEAD frames from the interpolated position toward the target? */
    const onPath = (i: number) => {
      const dir = travelDir()
      if (!dir) return false
      const k = (i - frameIndex()) * dir
      return k >= 0 && k <= PATH_LEAD && (targetIndex() - i) * dir >= 0
    }
    /**
     * Between the last drawn frame and the interpolated position (exclusive of
     * the drawn one): frames that arrive late here are still the next thing to
     * show while the displayed frame catches up, so they are kept. Bounded —
     * every draw advances drawnIndex past the ones it skips.
     */
    const inCatchUp = (i: number) => {
      if (drawnIndex < 0) return false
      const ci = frameIndex()
      if (ci > drawnIndex) return i > drawnIndex && i <= ci && i - drawnIndex <= CATCHUP_MAX
      if (ci < drawnIndex) return i < drawnIndex && i >= ci && drawnIndex - i <= CATCHUP_MAX
      return false
    }
    /** Frames that should be held decoded right now. */
    const inWindow = (i: number) =>
      reduce
        ? i === 0
        : Math.abs(i - targetIndex()) <= DECODE_AHEAD ||
          Math.abs(i - frameIndex()) <= DECODE_KEEP ||
          onPath(i) ||
          inCatchUp(i)
    /** Lower = more useful to keep decoded (cap eviction drops the highest first). */
    const relevance = (i: number) => {
      if (reduce) return i === 0 ? 0 : FRAME_COUNT
      if (onPath(i) || inCatchUp(i)) return 0
      return Math.min(Math.abs(i - targetIndex()), Math.abs(i - frameIndex()))
    }
    /** Frame of the outgoing (frozen) set worth keeping: the drawn one's neighbourhood only. */
    const anchorIndex = () => (drawnIndex >= 0 ? drawnIndex : frameIndex())
    const wanted = (set: FrameSet, i: number) =>
      set.frozen ? Math.abs(i - anchorIndex()) <= OUTGOING_KEEP : inWindow(i)
    const decodedCount = (set: FrameSet) => {
      let n = 0
      for (const f of set.frames) if (f) n++
      return n
    }

    let active: FrameSet | null = null // the set being drawn
    let incoming: FrameSet | null = null // set warming up after a breakpoint crossing

    // ── Frame sets + progressive, bounded loader ────────────────
    const createSet = (key: SetKey): FrameSet => {
      const set: FrameSet = {
        key,
        frames: Array.from<HTMLImageElement | null>({ length: FRAME_COUNT }).fill(null),
        loading: Array.from<HTMLImageElement | null>({ length: FRAME_COUNT }).fill(null),
        prefetching: Array.from<AbortController | null>({ length: FRAME_COUNT }).fill(null),
        fetched: Array.from<boolean>({ length: FRAME_COUNT }).fill(false),
        tries: Array.from<number>({ length: FRAME_COUNT }).fill(0),
        inFlight: 0,
        prefetchInFlight: 0,
        posterReq: null,
        poster: null,
        posterFailed: false,
        frozen: false,
        dead: false,
      }
      set.posterReq = loadImage(
        posterUrl(key),
        true,
        img => {
          set.posterReq = null
          if (set.dead) return release(img)
          set.poster = img
          onAsset(set)
        },
        () => {
          set.posterReq = null
          if (set.dead) return
          set.posterFailed = true
          if (set === incoming) maybePromote()
        },
      )
      pump(set)
      return set
    }

    const saveData = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData

    /**
     * Next frame to request, recomputed from the live position every time (so
     * jumps reprioritise pending work), in three tiers:
     *  1. path — the frame on screen's neighbourhood and the next PATH_LEAD
     *     frames toward the target, nearest the interpolated position first;
     *  2. destination — the rest of the decode window, nearest the target first;
     *  3. compressed-only prefetch of the rest of the sequence (active set only,
     *     at most PREFETCH_MAX at a time, skipped under Save-Data).
     * Tier 2 also stops at the set's MAX_DECODED cap (decoded + decoding), and
     * while travelling never takes the last PATH_RESERVE decode slots. Decode
     * jobs are returned even when every slot is busy: pump() then aborts the
     * least relevant prefetch to make room, so background prefetch can never
     * starve the frames on screen.
     */
    const nextJob = (set: FrameSet): { i: number; decode: boolean } | null => {
      const t = targetIndex()
      const c = frameIndex()
      const free = (i: number) =>
        !set.frames[i] && !set.loading[i] && !set.prefetching[i] && set.tries[i] < MAX_TRIES
      const decoding = set.inFlight - set.prefetchInFlight
      let best = -1
      let bestD = Infinity
      for (let i = 0; i < FRAME_COUNT; i++) {
        if (!free(i) || !(Math.abs(i - c) <= 1 || onPath(i))) continue
        const d = Math.abs(i - c)
        if (d < bestD) { bestD = d; best = i }
      }
      if (best >= 0 && !reduce) return { i: best, decode: true }
      const capped = decodedCount(set) + decoding >= MAX_DECODED[set.key]
      const reserved = travelDir() !== 0 && decoding >= CONCURRENCY - PATH_RESERVE
      if (!capped && !reserved) {
        best = -1
        bestD = Infinity
        for (let i = 0; i < FRAME_COUNT; i++) {
          if (!free(i) || !inWindow(i)) continue
          const d = Math.abs(i - t)
          if (d < bestD) { bestD = d; best = i }
        }
        if (best >= 0) return { i: best, decode: true }
      }
      if (reduce || saveData || set !== active) return null
      if (set.prefetchInFlight >= PREFETCH_MAX || set.inFlight >= CONCURRENCY) return null
      best = -1
      bestD = Infinity
      for (let i = 0; i < FRAME_COUNT; i++) {
        if (set.fetched[i] || !free(i)) continue
        const d = Math.abs(i - t)
        if (d < bestD) { bestD = d; best = i }
      }
      return best >= 0 ? { i: best, decode: false } : null
    }

    /** Decode request: an <img> held until decode() resolves. */
    const startDecode = (set: FrameSet, i: number) => {
      set.inFlight++
      const settle = (img: HTMLImageElement) => {
        if (set.loading[i] !== img) return false // cancelled
        set.loading[i] = null
        set.inFlight--
        return !set.dead
      }
      const img: HTMLImageElement = loadImage(
        frameUrl(set.key, i),
        true,
        ready => {
          if (!settle(img)) return
          set.fetched[i] = true
          if (wanted(set, i)) {
            set.frames[i] = ready
            enforceCap(set)
            onAsset(set)
          } else {
            release(ready) // compressed bytes stay in the HTTP cache
            if (set === incoming) maybePromote()
          }
          pump(set)
        },
        () => {
          if (!settle(img)) return
          set.tries[i]++
          release(img)
          pump(set)
          // Terminal (or retryable) failure: the frame held on screen may no
          // longer be waiting on anything — re-evaluate even if rAF is parked.
          onAsset(set)
        },
      )
      set.loading[i] = img
    }

    /** Compressed-only prefetch: fetch() into the HTTP cache, abortable, never decoded. */
    const startPrefetch = (set: FrameSet, i: number) => {
      const ctl = new AbortController()
      set.prefetching[i] = ctl
      set.inFlight++
      set.prefetchInFlight++
      const settle = () => {
        if (set.prefetching[i] !== ctl) return false // aborted
        set.prefetching[i] = null
        set.inFlight--
        set.prefetchInFlight--
        set.fetched[i] = true // cached, or attempted once: never prefetched again
        return !set.dead
      }
      fetch(frameUrl(set.key, i), { signal: ctl.signal })
        .then(r => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
        .then(
          () => { if (settle()) pump(set) },
          () => { if (settle()) pump(set) },
        )
    }

    const abortPrefetchAt = (set: FrameSet, i: number) => {
      const ctl = set.prefetching[i]
      if (!ctl) return
      set.prefetching[i] = null
      set.inFlight--
      set.prefetchInFlight--
      ctl.abort()
    }

    /** Abort the in-flight prefetch farthest from the target; false if there is none. */
    const abortLeastRelevantPrefetch = (set: FrameSet) => {
      const t = targetIndex()
      let worst = -1
      for (let i = 0; i < FRAME_COUNT; i++) {
        if (set.prefetching[i] && (worst < 0 || Math.abs(i - t) > Math.abs(worst - t))) worst = i
      }
      if (worst < 0) return false
      abortPrefetchAt(set, worst)
      return true
    }

    const pump = (set: FrameSet | null) => {
      if (!set || set.dead || set.frozen || disposed) return
      for (let guard = 0; guard < FRAME_COUNT; guard++) {
        const job = nextJob(set)
        if (!job) break
        if (set.inFlight >= CONCURRENCY && !(job.decode && abortLeastRelevantPrefetch(set))) break
        if (job.decode) startDecode(set, job.i)
        else startPrefetch(set, job.i)
      }
    }

    /** Hard cap: drop the least relevant decoded frames (never the one on screen). */
    const enforceCap = (set: FrameSet) => {
      let n = decodedCount(set)
      while (n > MAX_DECODED[set.key]) {
        let worst = -1
        for (let i = 0; i < FRAME_COUNT; i++) {
          const f = set.frames[i]
          if (f && f !== drawn && (worst < 0 || relevance(i) > relevance(worst))) worst = i
        }
        if (worst < 0) return
        release(set.frames[worst])
        set.frames[worst] = null
        n--
      }
    }

    /**
     * Drop decoded bitmaps outside the window (never the one on screen), and
     * cancel decode requests the displayed frame has already moved past, so
     * stale work never holds a slot the path needs.
     */
    const evict = (set: FrameSet | null) => {
      if (!set || set.dead || set.frozen) return
      const ci = frameIndex()
      const dir = travelDir()
      for (let i = 0; i < FRAME_COUNT; i++) {
        const img = set.frames[i]
        if (img && img !== drawn && !inWindow(i)) {
          release(img)
          set.frames[i] = null
        }
        const req = set.loading[i]
        if (req && dir && (i - ci) * dir < 0 && !inWindow(i)) {
          set.loading[i] = null
          set.inFlight--
          release(req)
        }
      }
      enforceCap(set)
    }

    /** Give frames that failed (e.g. during a network drop) a fresh set of attempts. */
    const resetTries = () => {
      for (const set of [active, incoming]) {
        if (!set || set.dead) continue
        set.tries.fill(0)
        pump(set)
      }
    }

    /**
     * Outgoing set on a breakpoint crossing: stop its loader, abort its
     * prefetches, and keep only the frame on screen plus a ±OUTGOING_KEEP
     * fallback neighbourhood (decoded or decoding) while the incoming set loads.
     */
    const freezeOutgoing = (set: FrameSet) => {
      set.frozen = true
      for (let i = 0; i < FRAME_COUNT; i++) {
        abortPrefetchAt(set, i)
        if (wanted(set, i)) continue
        const req = set.loading[i]
        if (req) {
          set.loading[i] = null
          set.inFlight--
          release(req)
        }
        const img = set.frames[i]
        if (img && img !== drawn) {
          release(img)
          set.frames[i] = null
        }
      }
    }

    /** Resume an outgoing set's normal loading (bounce-back, pending/abandoned incoming retry). */
    const unfreeze = (set: FrameSet | null) => {
      if (!set || !set.frozen) return
      set.frozen = false
      lastTi = lastCi = -1
      onPosition()
    }

    const disposeSet = (set: FrameSet | null) => {
      if (!set) return
      set.dead = true
      set.loading.forEach(release)
      set.prefetching.forEach(ctl => ctl?.abort())
      set.frames.forEach(release)
      release(set.posterReq)
      release(set.poster)
      set.loading = []
      set.prefetching = []
      set.frames = []
      set.posterReq = null
      set.poster = null
      set.inFlight = 0
      set.prefetchInFlight = 0
    }

    /** Window moved: release far bitmaps, then reprioritise loading toward the new target. */
    const onPosition = () => {
      const ti = targetIndex()
      const ci = frameIndex()
      if (ti === lastTi && ci === lastCi) return
      lastTi = ti
      lastCi = ci
      evict(active)
      evict(incoming)
      pump(active)
      pump(incoming)
      // Window moved while parked: frames that can no longer arrive stop holding the display.
      if (!raf && active) {
        const hit = pick(active, ci)
        if (hit && (hit.img !== drawn || hit.index !== drawnIndex)) dirty = true
        if (dirty) draw()
      }
    }

    /**
     * Frame to show for `index`. Direction-aware while this set is on screen:
     * the best frame lies between the one drawn and `index` (closest to
     * `index`) — never past the interpolated position, never back behind what
     * is drawn — so a jump holds the last frame until intermediate frames
     * arrive instead of skipping ahead and back. Otherwise (cold set, or
     * incoming set) the nearest decoded frame, else the poster; null if none.
     */
    const pick = (set: FrameSet | null, index: number): { img: HTMLImageElement; index: number } | null => {
      if (!set) return null
      const frames = set.frames
      if (drawnIndex >= 0 && drawn && frames[drawnIndex] === drawn) {
        const step = index >= drawnIndex ? -1 : 1
        for (let i = index; i !== drawnIndex; i += step) {
          const f = frames[i]
          if (f) return { img: f, index: i }
        }
        // Hold the drawn frame while any frame in between can still arrive
        // (decoding now, or still requestable); only if none can (failed, out
        // of the window, loader frozen) fall back to the nearest decoded frame.
        let pending = false
        for (let i = index; i !== drawnIndex && !pending; i += step) {
          pending = !!set.loading[i] || (!set.frozen && !set.dead && set.tries[i] < MAX_TRIES && inWindow(i))
        }
        if (pending || index === drawnIndex) return { img: drawn, index: drawnIndex }
      }
      for (let d = 0; d < FRAME_COUNT; d++) {
        const a = frames[index - d]
        if (a) return { img: a, index: index - d }
        const b = frames[index + d]
        if (b) return { img: b, index: index + d }
      }
      return set.poster ? { img: set.poster, index: 0 } : null
    }

    const incomingDone = (set: FrameSet) => set.inFlight === 0 && !set.posterReq && nextJob(set) === null

    /**
     * Promote the incoming set once it holds a decoded sequence frame close to
     * the current one — or, once its window has finished loading, its nearest
     * decoded frame. Its poster alone only replaces an outgoing set that has
     * nothing to show. A set with no decoded frame is dropped and retried (bounded).
     */
    const maybePromote = () => {
      if (!incoming || disposed) return
      const idx = frameIndex()
      const hit = pick(incoming, idx)
      const frameHit = hit && hit.img !== incoming.poster ? hit : null
      const activeHas = !!pick(active, idx)
      let promote = (!activeHas && !!hit) || (!!frameHit && Math.abs(frameHit.index - idx) <= 2)
      if (!promote && incomingDone(incoming)) {
        if (frameHit) promote = true
        else return failIncoming()
      }
      if (!promote) return
      disposeSet(active)
      active = incoming
      incoming = null
      setRetries = 0
      dirty = true
      lastTi = lastCi = -1
      onPosition() // evict + start prefetch for the newly active set
      if (!raf) draw()
    }

    const failIncoming = () => {
      if (!incoming) return
      const key = incoming.key
      disposeSet(incoming)
      incoming = null
      // While a retry is pending (and after giving up), the old set loads normally
      // so the picture keeps tracking scroll (cover-cropped, never blank).
      unfreeze(active)
      if (setRetries < MAX_SET_RETRIES) {
        setRetries++
        retryTimer = window.setTimeout(() => {
          retryTimer = 0
          if (disposed || incoming || wantKey() !== key || active?.key === key) return
          if (active) freezeOutgoing(active)
          incoming = createSet(key)
          maybePromote()
        }, SET_RETRY_MS * setRetries)
      }
    }

    const onAsset = (set: FrameSet) => {
      if (disposed) return
      if (set === incoming) maybePromote()
      if (set === active) {
        // Redraw only if this asset is a better match than what is on screen.
        const hit = pick(active, frameIndex())
        if (hit && hit.img !== drawn) dirty = true
      }
      if (dirty && !raf) draw()
    }

    // ── Canvas sizing (own content box) + drawing ──────────────
    const setPainted = (on: boolean) => {
      if (on) canvas.dataset.painted = '1'
      else delete canvas.dataset.painted
    }
    /** Whether the canvas backing store holds no drawn pixels (never drawn, or cleared by a resize). */
    let canvasBlank = canvas.dataset.painted !== '1'
    const applySize = (w: number, h: number) => {
      if (!(w > 0 && h > 0)) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const bw = Math.max(1, Math.round(w * dpr))
      const bh = Math.max(1, Math.round(h * dpr))
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw
        canvas.height = bh
        dirty = true // resizing the backing store clears it
        canvasBlank = true
      }
    }

    /** Discard a bitmap that failed to draw; the frame may be retried, the poster is dropped. */
    const discard = (set: FrameSet, hit: { img: HTMLImageElement; index: number }) => {
      if (hit.img === set.poster) {
        set.poster = null
      } else if (set.frames[hit.index] === hit.img) {
        set.frames[hit.index] = null
        set.tries[hit.index]++
      }
      if (hit.img !== drawn) release(hit.img)
    }

    const draw = () => {
      const idx = frameIndex()
      // Bounded: each failed attempt removes one candidate.
      for (let attempt = 0; attempt < 4; attempt++) {
        const hit = pick(active, idx)
        if (!hit) {
          // Nothing decoded yet: if the canvas has no pixels, hide it so the CSS
          // poster underlay shows; otherwise keep the previous picture (e.g. a
          // reduced-motion toggle restarting the engine) until a frame arrives.
          if (dirty) {
            if (canvasBlank) setPainted(false)
            drawn = null
            drawnIndex = -1
            dirty = false
          }
          return
        }
        if (!dirty && hit.img === drawn && hit.index === drawnIndex) return
        const img = hit.img
        const cw = canvas.width
        const ch = canvas.height
        const iw = img.naturalWidth
        const ih = img.naturalHeight
        if (!(iw > 0 && ih > 0)) {
          if (active) discard(active, hit)
          continue
        }
        const scale = Math.max(cw / iw, ch / ih)
        const dw = iw * scale
        const dh = ih * scale
        try {
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          ctx.fillStyle = '#07080A'
          if (dw < cw || dh < ch) ctx.fillRect(0, 0, cw, ch)
          ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh)
        } catch {
          // Bad bitmap: drop it; the last valid visual stays on the canvas (or the CSS poster).
          if (active) discard(active, hit)
          if (active) pump(active)
          continue
        }
        drawn = img
        drawnIndex = hit.index
        dirty = false
        canvasBlank = false
        setPainted(true)
        return
      }
    }

    // ── HUD (direct DOM writes, no React renders) ──────────────
    const hud = hudRef.current
    const hudValue = hudValueRef.current
    const hudUnit = hudUnitRef.current
    const updateHud = (p: number) => {
      if (!hud || !hudValue || !hudUnit) return
      const text = p.toFixed(2)
      if (text === hudText) return
      hudText = text
      hudValue.textContent = text
      publishRs(text)
      hudUnit.textContent = p >= 0.995 ? 'HORIZON' : 'RS'
      hud.style.setProperty('--bh-p', text)
    }

    // ── Inertial loop ──────────────────────────────────────────
    const tick = (now: number) => {
      raf = 0
      if (disposed) return
      const dt = last ? Math.min(MAX_DT, Math.max(0, (now - last) / 1000)) : 1 / 60
      last = now
      const lerp = lerpAt(beats, current)
      current += (target - current) * (1 - Math.pow(1 - lerp, dt * 60))
      const settled = Math.abs(target - current) < SETTLE
      if (settled) current = target
      try {
        onPosition()
        maybePromote()
        draw()
        updateHud(current)
      } finally {
        // The loop keeps scheduling even if a frame step throws.
        if (!settled && !document.hidden && !disposed) raf = requestAnimationFrame(tick)
        else last = 0
      }
    }

    const kick = () => {
      if (raf || disposed || document.hidden) return
      if (reduce) {
        // Static frame; the HUD stays pinned at the surface like the image.
        updateHud(0)
        if (dirty) draw()
        return
      }
      if (Math.abs(target - current) < SETTLE) {
        // Sub-threshold change: snap so the frame / HUD never stay one step behind.
        current = target
        onPosition()
        draw()
        updateHud(current)
        return
      }
      last = 0
      raf = requestAnimationFrame(tick)
    }

    /**
     * Re-read scroll progress. Programmatic scrolls before user input snap (no
     * sweep). A layout-only change (page height / viewport changed, scrollY
     * didn't) moves the position together with the target, so the background
     * never glides on its own; any glide already in progress is preserved.
     */
    let lastScrollY = window.scrollY
    const retarget = (layout = false) => {
      const prev = target
      target = readProgress()
      const y = window.scrollY
      const scrolled = y !== lastScrollY
      lastScrollY = y
      if (reduce || current === target) {
        // nothing to move
      } else if (!userInput && performance.now() < snapUntil) {
        current = target
        if (raf) { cancelAnimationFrame(raf); raf = 0 }
        dirty = dirty || drawnIndex !== frameIndex()
      } else if (layout && !scrolled && target !== prev) {
        current = clamp01(current + (target - prev))
        if (Math.abs(target - current) < SETTLE) current = target
        dirty = dirty || drawnIndex !== frameIndex()
      }
      onPosition()
      kick()
    }
    const onScroll = () => retarget()

    const onResize = () => {
      // DPR-only changes (window moved between displays) don't resize the canvas box.
      applySize(canvas.clientWidth, canvas.clientHeight)
      retarget(true)
      if (dirty && !raf) draw()
    }
    const onBreakpoint = () => {
      const key = wantKey()
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = 0 }
      setRetries = 0
      if (incoming?.key === key) return
      if (active?.key === key) {
        // Bounced back before the new set warmed up: drop it, resume the current one.
        disposeSet(incoming)
        incoming = null
        unfreeze(active)
        return
      }
      disposeSet(incoming)
      // Outgoing set: keep drawing what it holds (trimmed), but stop its loader.
      if (active) freezeOutgoing(active)
      incoming = createSet(key)
      maybePromote()
    }
    const onVisibility = () => {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf)
        raf = 0
        last = 0
      } else {
        resetTries()
        retarget()
      }
    }
    const inputEvents = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
    const onInput = () => {
      userInput = true
      inputEvents.forEach(ev => window.removeEventListener(ev, onInput))
    }

    if (canvas.dataset.painted !== '1') setPainted(false)
    applySize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight)
    active = createSet(wantKey())
    draw()
    updateHud(reduce ? 0 : current)

    // Canvas backing store follows the canvas's own box (not innerWidth/innerHeight).
    const canvasRo = new ResizeObserver(entries => {
      const entry = entries[entries.length - 1]
      const box = entry.contentBoxSize?.[0]
      applySize(box ? box.inlineSize : entry.contentRect.width, box ? box.blockSize : entry.contentRect.height)
      if (dirty) draw()
    })
    canvasRo.observe(canvas)

    // Page height changes (data, filters, "show all") shift progress without a scroll event.
    const contentTall = () => document.documentElement.scrollHeight > window.innerHeight + 1
    if (contentTall()) snapUntil = performance.now() + 1500
    const bodyRo = new ResizeObserver(() => {
      if (snapUntil === Number.POSITIVE_INFINITY && contentTall()) snapUntil = performance.now() + 1500
      retarget(true)
    })
    bodyRo.observe(document.body)

    // Manifest beats at idle (hardcoded fallback above is identical) — never competes with first frames.
    const ac = new AbortController()
    const loadManifest = () => {
      fetch(`${ROOT}manifest.json`, { signal: ac.signal })
        .then(r => (r.ok ? r.json() : null))
        .then(json => {
          const parsed = parseBeats(json)
          if (parsed && !disposed) beats = parsed
        })
        .catch(() => { /* keep fallback beats */ })
    }
    const hasIdle = 'requestIdleCallback' in window
    const idleId = hasIdle
      ? window.requestIdleCallback(loadManifest, { timeout: 4000 })
      : window.setTimeout(loadManifest, 2000)

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    inputEvents.forEach(ev => window.addEventListener(ev, onInput, { passive: true }))
    mq.addEventListener('change', onBreakpoint)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', resetTries)
    kick()

    return () => {
      disposed = true
      ac.abort()
      if (hasIdle) window.cancelIdleCallback(idleId)
      else clearTimeout(idleId)
      if (retryTimer) clearTimeout(retryTimer)
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      canvasRo.disconnect()
      bodyRo.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      inputEvents.forEach(ev => window.removeEventListener(ev, onInput))
      mq.removeEventListener('change', onBreakpoint)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', resetTries)
      disposeSet(active)
      disposeSet(incoming)
      active = null
      incoming = null
      drawn = null
    }
  }, [reduce])

  return (
    <>
      <div aria-hidden="true" className="bh-stage" style={STAGE_STYLE}>
        <canvas ref={canvasRef} className="bh-canvas" />
      </div>
      <div ref={hudRef} aria-hidden="true" className="bh-hud">
        <span className="bh-hud-rail">
          <span className="bh-hud-dot" />
        </span>
        <span className="bh-hud-label">
          <span ref={hudValueRef}>0.00</span> <span ref={hudUnitRef}>RS</span>
        </span>
      </div>
    </>
  )
}
