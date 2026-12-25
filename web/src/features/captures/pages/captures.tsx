import { useDeferredValue } from 'react'
import { Link, Outlet, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Search, X } from 'lucide-react'

import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { EmptyState, ReceiptGlyph, SearchGlyph } from '@/shared/ui/primitives/empty'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { SegmentGroup } from '@/shared/ui/primitives/segment-group'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useCapturePages, useCaptures } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoney } from '@/shared/hooks/use-money'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'
import { CaptureList } from '../components/capture-list'
import { CaptureReaderEmpty } from '../components/capture-empty'
import {
  captureMatches,
  captureQuery,
  captureViewOf,
  captureViews,
  compactCaptureSearch,
  type CaptureSearch,
  type CaptureView,
} from '../model/filters'
import { captureRow, captureTitle } from '../model/row'
import { captureStatus } from '../model/status'
import { useCapturesCopy, useReviewCopy } from '../copy'

const limit = 50

/**
 * The review desk: the queue on the left and the chosen capture (or its entry form) in the reader
 * pane on a desk, one screen at a time on a phone. The view and search live in the URL, so a
 * capture link brings its queue back with it.
 */
export function CapturesLayout() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useCapturesCopy()
  const search = useSearch({ from: '/manage/captures' })
  const navigate = useNavigate()
  const params = useParams({ strict: false }) as { ref?: string }
  const selectedRef = params.ref ?? ''
  const meta = useMeta()
  const money = useMoney()

  const q = search.q ?? ''
  const deferredQ = useDeferredValue(q.trim())
  const view = captureViewOf(search)
  const captures = useCapturePages(captureQuery(search, limit))
  const unitsOf = (code: string): number =>
    meta.data?.currencies.find((row) => row.code === code)?.minor_units ?? money.scale.units
  const currencies = (meta.data?.currencies ?? []).map((row) => row.code)
  const needle = deferredQ.toLowerCase()
  const rows = (captures.data?.pages.flatMap((page) => page.captures) ?? [])
    .filter((capture) => captureMatches(capture, needle))
    .map((capture) => captureRow(capture, unitsOf, t, currencies))
  const hasSearch = q.trim() !== ''

  const apply = (patch: Partial<CaptureSearch>) => {
    void navigate({
      to: '/manage/captures',
      search: compactCaptureSearch({ ...search, ...patch }),
      replace: true,
    })
  }

  const clearSearch = () => {
    apply({ q: undefined })
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {selectedRef === '' ? (
        <PageHeader {...copy} />
      ) : (
        <CaptureReviewHeader captureRef={selectedRef} />
      )}

      <Panel className="overflow-hidden">
        <div className="grid lg:grid-cols-[minmax(19rem,23rem)_minmax(0,1fr)]">
          <aside
            className={cn(
              'border-border min-w-0 lg:border-r',
              selectedRef === '' ? 'block' : 'hidden lg:block',
            )}
            aria-busy={captures.isFetching}
          >
            <div className="border-border space-y-3 border-b p-3 sm:p-4">
              <div className="relative">
                <Search
                  className="text-text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                  aria-hidden="true"
                  strokeWidth={1.75}
                />
                <TextInput
                  aria-label={t('capture.filters.search')}
                  placeholder={t('capture.filters.searchPlaceholder')}
                  value={q}
                  className="pr-9 pl-9"
                  onChange={(event) => {
                    const value = event.target.value
                    apply({ q: value === '' ? undefined : value })
                  }}
                />
                {q === '' ? null : (
                  <button
                    type="button"
                    aria-label={t('capture.filters.clearSearch')}
                    className="text-text-faint hover:text-text focus-visible:ring-accent/40 absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                    onClick={clearSearch}
                  >
                    <X className="size-3.5" aria-hidden="true" strokeWidth={2} />
                  </button>
                )}
              </div>

              <div className="max-w-full overflow-x-auto pb-0.5">
                <SegmentGroup
                  value={view}
                  options={captureViews.map((item) => ({
                    value: item,
                    label: t(`capture.view.${item}` as never),
                  }))}
                  onValueChange={(value) => {
                    const next = value as CaptureView
                    apply({
                      view: next === 'needs' ? undefined : (next as Exclude<CaptureView, 'needs'>),
                    })
                  }}
                />
              </div>
            </div>

            {captures.error === null ? null : (
              <div className="border-border border-b px-4 py-3">
                <Text as="p" tone="caption" className="text-danger" role="alert">
                  {apiError(captures.error)}
                </Text>
              </div>
            )}

            {captures.isPending ? (
              <SkeletonRows rows={6} />
            ) : rows.length === 0 ? (
              <EmptyState
                className="px-4 py-8 sm:px-5"
                glyph={hasSearch ? <SearchGlyph /> : <ReceiptGlyph />}
                title={
                  hasSearch
                    ? t('capture.filters.nothingMatches')
                    : view === 'needs'
                      ? t('capture.filters.emptyQueue')
                      : t('capture.filters.emptyViewTitle')
                }
                action={
                  hasSearch ? (
                    <Button tone="quiet" size="sm" onClick={clearSearch}>
                      {t('capture.filters.clearSearch')}
                    </Button>
                  ) : view === 'needs' ? (
                    <Link
                      {...deeplink.newCapture()}
                      className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
                    >
                      {t('capture.filters.captureOne')}
                    </Link>
                  ) : undefined
                }
              >
                {hasSearch
                  ? t('capture.filters.noMatch')
                  : view === 'needs'
                    ? t('capture.filters.allSettled')
                    : t('capture.filters.emptyViewBody')}
              </EmptyState>
            ) : (
              <CaptureList rows={rows} selectedRef={selectedRef} search={search} />
            )}

            {captures.hasNextPage ? (
              <div className="border-border flex justify-center border-t p-4">
                <Button
                  tone="quiet"
                  size="sm"
                  loading={captures.isFetchingNextPage}
                  onClick={() => {
                    void captures.fetchNextPage()
                  }}
                >
                  {t('capture.filters.loadMore')}
                </Button>
              </div>
            ) : null}
          </aside>

          <section
            className={cn('min-w-0', selectedRef === '' ? 'hidden lg:block' : 'block')}
            aria-label={t('capture.review.paneLabel')}
          >
            <Outlet />
          </section>
        </div>
      </Panel>
    </div>
  )
}

/** The desk with no capture chosen: on a wide screen the reader side waits for a row. */
export function CapturesIndexPage() {
  return <CaptureReaderEmpty />
}

/** One capture selected: the trail names it and the queue crumb is the way back. */
function CaptureReviewHeader({ captureRef }: { captureRef: string }) {
  const { t } = useTranslation()
  const held = useCaptures({ refs: captureRef, limit: 1 })
  const capture = held.data?.captures[0]
  const title = capture === undefined ? t('capture.review.paneLabel') : captureTitle(capture, t)
  const copy = useReviewCopy({
    title,
    extractionError: capture?.extraction_error,
    pending:
      capture === undefined || capture.status === 'extracting' || capture.status === 'pending',
    status: capture === undefined ? '' : captureStatus(capture.status, t).label,
  })

  return <PageHeader {...copy} />
}
