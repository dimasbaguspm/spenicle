import { useSyncExternalStore, type ReactNode } from 'react'

/**
 * Two named halves of the one breakpoint this product actually switches on. `lg` is where the
 * shell grows a header, so it is also where a screen may afford its title, its rail and its
 * full-width table. Below it, the same screen says less: a breadcrumb, a sheet, a card.
 */
export function BreakpointTablet({ children }: { children: ReactNode }) {
  return <div className="lg:hidden">{children}</div>
}

export function BreakpointDesktop({ children }: { children: ReactNode }) {
  return <div className="hidden lg:block">{children}</div>
}

/**
 * The same breakpoint as a boolean, for the one component that must mount one tree or the other
 * instead of hiding half of it: a picker is a sheet on a phone and a list on a desk, and both
 * presentations cannot be in the DOM at once. A runtime without matchMedia (a test runner, a
 * prerender) answers as a desk rather than throwing.
 */
const query = '(min-width: 64rem)'

const media = (): MediaQueryList | null =>
  typeof window.matchMedia === 'function' ? window.matchMedia(query) : null

const subscribe = (onChange: () => void) => {
  const list = media()

  if (list !== null) {
    list.addEventListener('change', onChange)
  }

  return () => {
    list?.removeEventListener('change', onChange)
  }
}

const snapshot = () => media()?.matches ?? true

export function useDesktop(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false)
}
