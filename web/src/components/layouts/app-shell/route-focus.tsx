import { useRouter } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

import { useDesktop } from '@/components/primitives/breakpoint'

const workspacePrefixes = ['/manage/mail/messages', '/manage/captures']

const insideWorkspace = (path: string): boolean =>
  workspacePrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))

/**
 * Name the screen that just arrived. The scroll is already back at the top, but focus stayed on the
 * link that was taken, so the next Tab starts in the old screen and a screen reader keeps reading
 * where the last one ended. The heading is the new screen's name, so that is where focus goes; a
 * screen that has no heading (a bare redirect, a lazily loaded chunk still arriving) hands focus to
 * the column instead, which is still the top of the new page.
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
 *
 * `onRendered` is the router's own post-commit event — the one scroll restoration rides — so the
 * heading of the new screen is in the tree when it fires. A frame after a render is not enough:
 * the route's content lands in a later commit than the shell that observes the path.
 */
export function RouteFocus() {
  const router = useRouter()
  const desktop = useDesktop()
  const shown = useRef(router.state.location.pathname)

  useEffect(() => {
    return router.subscribe('onRendered', (event) => {
      const path = event.toLocation.pathname
      const previous = shown.current

      if (previous === path) {
        return
      }

      shown.current = path

      // opening a row in a desk's reader pane is not leaving the queue: the list keeps its scroll
      // and its focus instead of jumping back to the screen headline
      if (desktop && insideWorkspace(previous) && insideWorkspace(path)) {
        return
      }

      focusScreenHeadline()
    })
  }, [desktop, router])

  return null
}
