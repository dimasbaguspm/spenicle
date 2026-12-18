import { redirect } from '@tanstack/react-router'

/**
 * The capture's review-entry step is the new-entry composer now: keep the old address as a
 * signpost so links and bookmarks still land on the prefilled form.
 */
export function captureDraftRedirect(ref: string) {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- the router's own control flow
  throw redirect({ to: '/ledger/new', search: { mode: 'manual', capture: ref } })
}
