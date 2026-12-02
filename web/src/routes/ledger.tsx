import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { EmptyState, SearchGlyph } from '@/components/primitives/empty'
import { PageHeader } from '@/components/primitives/page-header'
import { Button } from '@/components/primitives/button'

import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { useEntryPages } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { useMoney } from '@/hooks/use-money'
import { useApiError } from '@/hooks/use-api-error'
import { usePayees } from '@/hooks/queries/use-payees'
import { useFilterQuery } from '@/hooks/use-filter-query'
import {
  EntryFilterChips,
  EntryFilterRail,
  EntryFilterSheet,
  EntryRegister,
  accountIndex,
  entryFilterSpec,
  useLedgerCopy,
} from '@/modules'

const listLimit = 100

/**
 * The register: a filter rail on a wide screen, a filter sheet on a phone, and the list in
 * between. The filter itself is the `entryFilterSpec` over the URL, so this screen never spells a
 * query param and a narrowed view is a link.
 */
export function LedgerPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useLedgerCopy()
  const search = useSearch({ from: '/ledger' })
  const navigate = useNavigate({ from: '/ledger' })
  const meta = useMeta()
  const payees = usePayees()
  const money = useMoney()

  const filters = useFilterQuery({
    search,
    onChange: (next) => {
      void navigate({ search: next, replace: true })
    },
    spec: entryFilterSpec,
    limit: listLimit,
  })

  const entries = useEntryPages(filters.query)

  const accounts = meta.data?.accounts ?? []
  const index = accountIndex(accounts)
  const rows = entries.data?.pages.flatMap((page) => page.entries) ?? []
  const payeeRows = payees.data?.payees ?? []

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <div className="grid gap-6 lg:grid-cols-[20%_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <EntryFilterRail
            value={filters.value}
            onApply={filters.apply}
            accounts={accounts}
            payees={payeeRows}
            total={rows.length}
          />
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex items-center justify-between gap-3 lg:hidden">
            <EntryFilterSheet
              value={filters.value}
              onApply={filters.apply}
              onClear={filters.clear}
              accounts={accounts}
              payees={payeeRows}
            />
            <Text as="p" tone="caption" className="text-text-faint">
              {rows.length === 0
                ? t('entry.ledger.nothingMatched')
                : t('entry.ledger.count', { count: rows.length })}
            </Text>
          </div>

          <EntryFilterChips
            value={filters.value}
            accounts={accounts}
            payees={payeeRows}
            onDismiss={(key) => {
              filters.apply({ ...filters.value, [key]: undefined })
            }}
            onClearAll={filters.clear}
          />

          {entries.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger" role="alert">
              {apiError(entries.error)}
            </Text>
          )}

          <Panel>
            {entries.isPending ? (
              <div className="space-y-3 p-5 sm:p-6" aria-hidden="true">
                <div className="bg-surface-raised/60 h-3 w-1/3 animate-pulse rounded" />
                <div className="bg-surface-raised/60 h-3 w-2/3 animate-pulse rounded" />
              </div>
            ) : null}

            {rows.length === 0 && entries.isSuccess ? (
              <EmptyState glyph={<SearchGlyph />} title={t('entry.ledger.emptyTitle')}>
                {t('entry.ledger.emptyBody')}
              </EmptyState>
            ) : null}

            {rows.length === 0 ? null : (
              <EntryRegister entries={rows} accounts={index} scale={money.scale} />
            )}

            {entries.hasNextPage ? (
              <div className="border-border flex justify-center border-t p-4">
                <Button
                  tone="quiet"
                  size="sm"
                  loading={entries.isFetchingNextPage}
                  onClick={() => {
                    void entries.fetchNextPage()
                  }}
                >
                  {t('entry.movements.loadMore')}
                </Button>
              </div>
            ) : null}
          </Panel>
        </div>
      </div>
    </div>
  )
}
