import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'

import { ListSummary, type ListSummaryItem } from '@/shared/ui/primitives/list-summary'
import { ListToolbar } from '@/shared/ui/primitives/list-toolbar'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { EmptyState, SearchGlyph } from '@/shared/ui/primitives/empty'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { listApiQuery } from '@/shared/lib/list-query'
import { cn } from '@/shared/lib/cn'
import { usePayeePages } from '../queries'
import { PayeeList } from '../components/payee-list'
import { payeeRows } from '../model/row'
import { usePayeesCopy } from '../copy'

function summaryItems(
  payees: NonNullable<ReturnType<typeof useMeta>['data']>['payees'],
  t: TFunction,
): ListSummaryItem[] {
  const all = payees ?? []
  const active = all.filter((payee) => payee.archived !== true)
  const noDefaults = active.filter(
    (payee) => payee.default_account_ref === undefined || payee.default_category_ref === undefined,
  ).length
  const archived = all.length - active.length

  return [
    {
      key: 'active',
      label: t('payee.list.summaryActive'),
      value: active.length,
    },
    {
      key: 'noDefaults',
      label: t('payee.list.summaryNoDefaults'),
      value: noDefaults,
    },
    {
      key: 'archived',
      label: t('payee.list.summaryArchived'),
      value: archived,
    },
  ]
}

export function PayeesPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = usePayeesCopy()
  const search = useSearch({ from: '/manage/payees' })
  const navigate = useNavigate({ from: '/manage/payees' })
  const payees = usePayeePages({ limit: 50, ...listApiQuery(search) })
  const meta = useMeta()

  const rows = payeeRows(
    payees.data?.pages.flatMap((page) => page.payees) ?? [],
    meta.data?.accounts ?? [],
  )
  const filtered = (search.q ?? '') !== '' || search.status !== undefined

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {meta.data === undefined ? null : (
        <ListSummary compact items={summaryItems(meta.data.payees, t)} />
      )}

      <ListToolbar
        search={search}
        onChange={(next) => {
          void navigate({ search: next, replace: true })
        }}
        placeholder={t('payee.list.search')}
        count={t('list.count', { count: rows.length })}
      />

      {payees.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(payees.error)}
        </Text>
      )}

      {payees.isPending ? (
        <Panel>
          <SkeletonRows rows={3} />
        </Panel>
      ) : rows.length === 0 ? (
        <Panel>
          <EmptyState
            glyph={<SearchGlyph />}
            title={filtered ? t('common.nothingFound') : t('payee.list.empty')}
            action={
              filtered ? (
                <Button
                  tone="quiet"
                  size="sm"
                  onClick={() => {
                    void navigate({ search: {}, replace: true })
                  }}
                >
                  {t('list.clearFilters')}
                </Button>
              ) : (
                <Link
                  to="/manage/payees/new"
                  className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
                >
                  <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
                  {t('payee.list.newPayee')}
                </Link>
              )
            }
          >
            {filtered ? t('list.noMatchesBody') : t('payee.list.empty')}
          </EmptyState>
        </Panel>
      ) : (
        <Panel>
          <PayeeList rows={rows} />

          {payees.hasNextPage ? (
            <div className="border-border flex justify-center border-t p-4">
              <Button
                tone="quiet"
                size="sm"
                loading={payees.isFetchingNextPage}
                onClick={() => {
                  void payees.fetchNextPage()
                }}
              >
                {t('entry.movements.loadMore')}
              </Button>
            </div>
          ) : null}
        </Panel>
      )}
    </div>
  )
}
