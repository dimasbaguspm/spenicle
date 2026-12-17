import type { Paths } from '@/shared/api/types'
import { text } from '@/shared/lib/text'

type CaptureFilters = NonNullable<Paths['/api/captures']['get']['parameters']['query']>

/** The four questions the queue answers, strongest first. */
export const captureViews = ['needs', 'reading', 'settled', 'all'] as const

export type CaptureView = (typeof captureViews)[number]

/** `needs` is the default view and stays out of the URL; the other three travel. */
export type CaptureSearch = {
  view?: Exclude<CaptureView, 'needs'> | undefined
  q?: string | undefined
}

export const noCaptureFilters: CaptureSearch = {}

const viewStatuses: Record<CaptureView, string | undefined> = {
  needs: 'pending,duplicate,failed',
  reading: 'extracting',
  settled: 'approved,rejected',
  all: undefined,
}

export function captureViewOf(search: CaptureSearch): CaptureView {
  return search.view ?? 'needs'
}

/** A URL is untrusted text: keep what the queue understands and drop everything else. */
export function captureSearch(raw: Record<string, unknown>): CaptureSearch {
  const view = text(raw.view)

  return compactCaptureSearch({
    view: view === 'reading' || view === 'settled' || view === 'all' ? view : undefined,
    q: text(raw.q),
  })
}

export function compactCaptureSearch(search: CaptureSearch): CaptureSearch {
  const next: CaptureSearch = {}

  if (search.view !== undefined) {
    next.view = search.view
  }

  if (search.q !== undefined && search.q !== '') {
    next.q = search.q
  }

  return next
}

/** One place where the queue URL becomes a request: a view maps to the statuses the API takes. */
export function captureQuery(search: CaptureSearch, limit: number): Omit<CaptureFilters, 'cursor'> {
  const status = viewStatuses[captureViewOf(search)]
  const query: Omit<CaptureFilters, 'cursor'> = { limit }

  if (status !== undefined) {
    query.status = status
  }

  return query
}

/** The search stays in the browser over loaded pages because the capture route has no text filter. */
export function captureMatches(
  capture: {
    ref: string
    raw_text?: string | undefined
    draft_json?: string | undefined
    extraction_error?: string | undefined
  },
  needle: string,
): boolean {
  if (needle === '') {
    return true
  }

  const haystack = [
    capture.ref,
    capture.raw_text ?? '',
    capture.draft_json ?? '',
    capture.extraction_error ?? '',
  ]
    .join('\n')
    .toLowerCase()

  return haystack.includes(needle)
}
