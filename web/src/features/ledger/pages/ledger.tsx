import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { EmptyState, SearchGlyph } from '@/shared/ui/primitives/empty'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Button } from '@/shared/ui/primitives/button'

import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { useEntryPages } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoney } from '@/shared/hooks/use-money'
import { useApiError } from '@/shared/hooks/use-api-error'
import { usePayees } from '@/features/payees'
import { useFilterQuery } from '@/shared/hooks/use-filter-query'
import { EntryFilterBar } from '../components/ledger-filter-bar'
import { EntryRegister } from '../components/entry-register'
import { EntryCompactList } from '../components/entry-compact-list'
import { EntryCardList } from '../components/entry-card-list'
import { accountIndex } from '@/shared/lib/account'
import { entryFilterSpec } from '../model/filters'
import { useLedgerView } from '../use-ledger-view'
import { useLedgerCopy } from '../copy'

const listLimit = 100

/**
 * The entries list: a filter toolbar on every screen, a filter sheet on a phone, and the
 * chosen list view below. The filter itself is the `entryFilterSpec` over the URL, so this screen never spells a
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
  const { view, setView } = useLedgerView()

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

      <div className="min-w-0 space-y-4">
        <EntryFilterBar
          drawerId="ledger"
          value={filters.value}
          onApply={filters.apply}
          onClear={filters.clear}
          accounts={accounts}
          payees={payeeRows}
          total={rows.length}
          view={view}
          onViewChange={setView}
        />

        {entries.error === null ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {apiError(entries.error)}
          </Text>
        )}

        <Panel>
          {entries.isPending ? <SkeletonRows rows={6} /> : null}

          {rows.length === 0 && entries.isSuccess ? (
            <EmptyState glyph={<SearchGlyph />} title={t('entry.ledger.emptyTitle')}>
              {t('entry.ledger.emptyBody')}
            </EmptyState>
          ) : null}

          {rows.length === 0 ? null : view === 'register' ? (
            <EntryRegister entries={rows} accounts={index} scale={money.scale} />
          ) : view === 'compact' ? (
            <EntryCompactList entries={rows} accounts={index} scale={money.scale} />
          ) : (
            <EntryCardList entries={rows} accounts={index} scale={money.scale} />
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
  )
}
