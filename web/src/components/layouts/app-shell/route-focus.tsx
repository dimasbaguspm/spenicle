import { useRouterState } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

/**
 * Name the screen that just arrived. The scroll is already back at the top, but focus stayed on the
 * link that was taken, so the next Tab starts in the old screen and a screen reader keeps reading
 * where the last one ended. The heading is the new screen's name, so that is where focus goes; a
 * screen that has no heading yet (a lazily loaded chunk still arriving) hands focus to the column
 * instead, which is still the top of the new page.
 */
export function focusScreenHeadline(doc: Document = document): void {
  const main = doc.getElementById('content')
  const target = main?.querySelector('h1') ?? main

  if (target === null || target === undefined) {
    return
  }

  target.tabIndex = -1
  target.focus({ preventScroll: true })
}

/**
 * Runs on a path change and never on the first paint: an arrival at a screen is the moment focus
 * has to move, and a search parameter that narrows the same list is not an arrival.
 */
export function RouteFocus() {
  const path = useRouterState({ select: (state) => state.location.pathname })
  const shown = useRef(path)

  useEffect(() => {
    if (shown.current === path) {
      return
    }

    shown.current = path

    // the route's own components land in the same commit; one frame puts the heading in the tree
    const frame = requestAnimationFrame(() => {
      focusScreenHeadline()
    })

    return () => {
      cancelAnimationFrame(frame)
    }
  }, [path])

  return null
}
