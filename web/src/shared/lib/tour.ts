/**
 * Which tour a screen carries. The words are the catalog's — `tour.<id>.point1..3` — so a tour is
 * read in the reader's language and a screen only names the tour it wants. The browser remembers
 * which ones it has seen (`lib/tour.ts`), so a tour opens itself on the first visit and never again.
 */
export type TourId =
  | 'dashboard'
  | 'ledger'
  | 'entry'
  | 'accounts'
  | 'categories'
  | 'payees'
  | 'analytics'
  | 'recurring'
  | 'rules'
  | 'captures'
  | 'imports'
  | 'exports'
  | 'rates'
  | 'settings'

export type Tour = { id: TourId }

const tour = (id: TourId): Tour => ({ id })

export const tours: Record<TourId, Tour> = {
  dashboard: tour('dashboard'),
  ledger: tour('ledger'),
  entry: tour('entry'),
  accounts: tour('accounts'),
  categories: tour('categories'),
  payees: tour('payees'),
  analytics: tour('analytics'),
  recurring: tour('recurring'),
  rules: tour('rules'),
  captures: tour('captures'),
  imports: tour('imports'),
  exports: tour('exports'),
  rates: tour('rates'),
  settings: tour('settings'),
}

/** How many points every tour carries. A fourth means a key, and the type says so. */
export const tourPoints = [1, 2, 3] as const

/** The three keys a tour id resolves to, for the popover that shows them. */
export function tourPointKeys(id: TourId): string[] {
  return tourPoints.map((point) => `tour.${id}.point${String(point)}`)
}
