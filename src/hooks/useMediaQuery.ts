import { useSyncExternalStore } from 'react'

/** Subscribes to a CSS media query (SSR-safe, tear-free). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    cb => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', cb)
      return () => mql.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** True only on hover-capable fine pointers (mouse/trackpad) with motion allowed. */
export function useFineMotion(): boolean {
  const fine = useMediaQuery('(hover: hover) and (pointer: fine)')
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)')
  return fine && !reduce
}
