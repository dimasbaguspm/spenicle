import { useDeferredValue, useState } from 'react'
import { Link, Outlet, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Mail, Search, SlidersHorizontal, X } from 'lucide-react'

import { Button, buttonStyles } from '@/components/primitives/button'
import { DateInput } from '@/components/primitives/date-input'
import { EmptyState, MailGlyph, SearchGlyph } from '@/components/primitives/empty'
import { Field } from '@/components/primitives/field'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { SkeletonRows } from '@/components/primitives/skeleton'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { useApiError } from '@/hooks/use-api-error'
import { useMessagePages } from '@/hooks/queries/use-intake'
import { deeplink } from '@/lib/deeplink'
import { cn } from '@/lib/cn'
import {
  MessageList,
  MessageReaderEmpty,
  compactMessageSearch,
  messageFilterCount,
  messageQuery,
  messageStatuses,
  useMessagesCopy,
  type MessageSearch,
  type MessageStatusFilter,
} from '@/modules'

const limit = 50

/**
 * The inbox: a compact list beside the reader on a desk, and one at a time on a phone. Every
 * narrowing lives in the URL, so a message link carries the list it came from.
 */
export function MailMessagesLayout() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useMessagesCopy()
  const search = useSearch({ from: '/manage/mail/messages' })
  const navigate = useNavigate()
  const params = useParams({ strict: false }) as { ref?: string }
  const selectedRef = params.ref ?? ''

  const [filtersOpen, setFiltersOpen] = useState(
    search.from !== undefined || search.since !== undefined,
  )
  const text = search.q ?? ''
  const fromText = search.from ?? ''
  // the URL is the filter; the query trails the inputs by a deferred render so typing stays smooth
  const deferredQ = useDeferredValue(text.trim())
  const deferredFrom = useDeferredValue(fromText.trim())
  const query = compactMessageSearch({
    ...search,
    q: deferredQ === '' ? undefined : deferredQ,
    from: deferredFrom === '' ? undefined : deferredFrom,
  })

  const apply = (patch: Partial<MessageSearch>) => {
    const next = compactMessageSearch({ ...search, ...patch })

    void navigate({ to: '/manage/mail/messages', search: next, replace: true })
  }

  const clearAll = () => {
    setFiltersOpen(false)
    void navigate({ to: '/manage/mail/messages', search: {}, replace: true })
  }

  const messages = useMessagePages(messageQuery(query, limit))
  const rows = messages.data?.pages.flatMap((page) => page.messages) ?? []
  const hasFilters = messageFilterCount(search) > 0
  const advancedCount = [search.from, search.since, search.watch].filter(
    (value) => value !== undefined,
  ).length
  const statusOptions = [
    { value: '', label: t('message.filter.all') },
    ...messageStatuses.map((status) => ({
      value: status,
      label: t(`message.status.${status}` as never),
    })),
  ]

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        {...copy}
        action={
          <Link {...deeplink.mail()} className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}>
            <Mail className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('message.mailbox')}
          </Link>
        }
      />

      <Panel className="overflow-hidden">
        <div className="grid lg:grid-cols-[minmax(19rem,23rem)_minmax(0,1fr)]">
          <aside
            className={cn(
              'border-border min-w-0 lg:border-r',
              selectedRef === '' ? 'block' : 'hidden lg:block',
            )}
            aria-busy={messages.isFetching}
          >
            <div className="border-border space-y-3 border-b p-3 sm:p-4">
              <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="text-text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                    aria-hidden="true"
                    strokeWidth={1.75}
                  />
                  <TextInput
                    aria-label={t('message.search')}
                    placeholder={t('message.searchPlaceholder')}
                    value={text}
                    className="pr-9 pl-9"
                    onChange={(event) => {
                      const value = event.target.value
                      apply({ q: value === '' ? undefined : value })
                    }}
                  />
                  {text === '' ? null : (
                    <button
                      type="button"
                      aria-label={t('message.clearSearch')}
                      className="text-text-faint hover:text-text focus-visible:ring-accent/40 absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                      onClick={() => {
                        apply({ q: undefined })
                      }}
                    >
                      <X className="size-3.5" aria-hidden="true" strokeWidth={2} />
                    </button>
                  )}
                </div>

                <Button
                  tone={filtersOpen || advancedCount > 0 ? 'quiet' : 'ghost'}
                  size="sm"
                  leadingIcon={SlidersHorizontal}
                  aria-label={t('message.filters')}
                  aria-expanded={filtersOpen}
                  aria-controls="mail-advanced-filters"
                  className="shrink-0 px-2.5"
                  onClick={() => {
                    setFiltersOpen((open) => !open)
                  }}
                >
                  <span className="hidden sm:inline">{t('message.filters')}</span>
                  {advancedCount === 0 ? null : (
                    <span className="bg-primary-soft text-text rounded-full px-1.5 font-mono text-[0.625rem]">
                      {advancedCount}
                    </span>
                  )}
                </Button>
              </div>

              <div className="max-w-full overflow-x-auto pb-0.5">
                <SegmentGroup
                  value={search.status ?? ''}
                  options={statusOptions}
                  onValueChange={(value) => {
                    apply({
                      status: value === '' ? undefined : (value as MessageStatusFilter),
                    })
                  }}
                />
              </div>

              {filtersOpen ? (
                <div
                  id="mail-advanced-filters"
                  className="border-border bg-surface-sunken/50 grid gap-3 rounded-md border p-3 sm:grid-cols-2"
                >
                  <Field label={t('message.filtersFrom')}>
                    <TextInput
                      aria-label={t('message.filtersFrom')}
                      placeholder="receipts@shop.example"
                      value={fromText}
                      onChange={(event) => {
                        const value = event.target.value
                        apply({ from: value === '' ? undefined : value })
                      }}
                    />
                  </Field>
                  <Field label={t('message.filtersSince')}>
                    <DateInput
                      aria-label={t('message.filtersSince')}
                      value={search.since ?? ''}
                      onChange={(event) => {
                        apply({
                          since: event.target.value === '' ? undefined : event.target.value,
                        })
                      }}
                    />
                  </Field>
                </div>
              ) : null}

              {hasFilters ? (
                <div className="flex flex-wrap items-center gap-2">
                  {search.from === undefined ? null : (
                    <FilterChip
                      label={t('message.chipFrom', { value: search.from })}
                      onRemove={() => {
                        apply({ from: undefined })
                      }}
                    />
                  )}
                  {search.since === undefined ? null : (
                    <FilterChip
                      label={t('message.chipSince', { value: search.since })}
                      onRemove={() => {
                        apply({ since: undefined })
                      }}
                    />
                  )}
                  {search.watch === undefined ? null : (
                    <FilterChip
                      label={t('message.filteredBy', { pattern: search.watch })}
                      onRemove={() => {
                        apply({ watch: undefined })
                      }}
                    />
                  )}
                  <button
                    type="button"
                    className="text-text-faint hover:text-text text-xs underline-offset-4 transition-colors hover:underline"
                    onClick={clearAll}
                  >
                    {t('message.clearFilters')}
                  </button>
                </div>
              ) : null}
            </div>

            {messages.error === null ? null : (
              <div className="border-border border-b px-4 py-3">
                <Text as="p" tone="caption" className="text-danger" role="alert">
                  {apiError(messages.error)}
                </Text>
              </div>
            )}

            {messages.isPending ? (
              <SkeletonRows rows={6} />
            ) : rows.length === 0 ? (
              <EmptyState
                className="px-4 py-8 sm:px-5"
                glyph={hasFilters ? <SearchGlyph /> : <MailGlyph />}
                title={hasFilters ? t('message.searchEmptyTitle') : t('message.emptyTitle')}
                action={
                  hasFilters ? (
                    <Button tone="quiet" size="sm" onClick={clearAll}>
                      {t('message.clearFilters')}
                    </Button>
                  ) : (
                    <Link
                      {...deeplink.mail()}
                      className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
                    >
                      {t('message.goMailbox')}
                    </Link>
                  )
                }
              >
                {hasFilters ? t('message.searchEmpty') : t('message.empty')}
              </EmptyState>
            ) : (
              <MessageList messages={rows} selectedRef={selectedRef} search={search} />
            )}

            {messages.hasNextPage ? (
              <div className="border-border flex justify-center border-t p-4">
                <Button
                  tone="quiet"
                  size="sm"
                  loading={messages.isFetchingNextPage}
                  onClick={() => {
                    void messages.fetchNextPage()
                  }}
                >
                  {t('message.loadMore')}
                </Button>
              </div>
            ) : null}
          </aside>

          <section
            className={cn('min-w-0', selectedRef === '' ? 'hidden lg:block' : 'block')}
            aria-label={t('message.detail')}
          >
            <Outlet />
          </section>
        </div>
      </Panel>
    </div>
  )
}

/** The inbox with no row chosen: on a desk it fills the reader side until a message is picked. */
export function MailMessagesIndexPage() {
  return <MessageReaderEmpty />
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const { t } = useTranslation()

  return (
    <span className="border-border text-text-muted inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs">
      <span className="truncate">{label}</span>
      <button
        type="button"
        aria-label={t('message.clearFilter')}
        className="text-text-faint hover:text-text shrink-0"
        onClick={onRemove}
      >
        <X className="size-3" aria-hidden="true" strokeWidth={2} />
      </button>
    </span>
  )
}
