export const rateSorts = ['code', 'rate-asc', 'rate-desc'] as const
export type RateSort = (typeof rateSorts)[number]

export const rateViews = ['base', 'quote'] as const
export type RateView = (typeof rateViews)[number]

export type RatesSearch = {
  day?: string | undefined
  q?: string | undefined
  sort?: RateSort | undefined
  view?: RateView | undefined
  pinned?: '1' | undefined
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined

/** URL is untrusted text: keep only what the rate explorer understands. */
export function ratesSearch(raw: Record<string, unknown>): RatesSearch {
  const day = text(raw.day)
  const q = text(raw.q)
  const sort = rateSorts.find((value) => value === raw.sort)
  const view = rateViews.find((value) => value === raw.view)

  const validDay =
    day !== undefined &&
    dayPattern.test(day) &&
    !Number.isNaN(new Date(`${day}T00:00:00Z`).getTime()) &&
    new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day

  return {
    ...(validDay && day !== undefined ? { day } : {}),
    ...(q !== undefined ? { q } : {}),
    ...(sort !== undefined && sort !== 'code' ? { sort } : {}),
    ...(view !== undefined && view !== 'base' ? { view } : {}),
    ...(raw.pinned === '1' ? { pinned: '1' as const } : {}),
  }
}

export function ratesFilterCount(search: RatesSearch): number {
  return [
    search.day !== undefined,
    (search.q ?? '') !== '',
    search.sort !== undefined,
    search.view !== undefined,
    search.pinned === '1',
  ].filter(Boolean).length
}
