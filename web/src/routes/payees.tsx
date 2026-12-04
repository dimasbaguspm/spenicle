import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/components/primitives/page-header'
import { Button, buttonStyles } from '@/components/primitives/button'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { DebounceForm, TextField } from '@/components/primitives/form'
import { SkeletonRows } from '@/components/primitives/skeleton'
import { useApiError } from '@/hooks/use-api-error'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePayeePages } from '@/hooks/queries/use-payees'
import { cn } from '@/lib/cn'
import { PayeeList, payeeRows, usePayeesCopy } from '@/modules'

export function PayeesPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = usePayeesCopy()
  const [query, setQuery] = useState('')
  const payees = usePayeePages({
    limit: 50,
    ...(query.trim() === '' ? {} : { query: query.trim() }),
  })
  const meta = useMeta()

  const rows = payeeRows(
    payees.data?.pages.flatMap((page) => page.payees) ?? [],
    meta.data?.accounts ?? [],
  )

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <DebounceForm<{ q: string }>
        className="max-w-sm"
        defaultValues={{ q: '' }}
        onDebounce={(values) => {
          setQuery(values.q)
        }}
      >
        {() => (
          <TextField<{ q: string }>
            name="q"
            label={t('account.balances.search')}
            placeholder={t('payee.list.search')}
          />
        )}
      </DebounceForm>

      {payees.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(payees.error)}
        </Text>
      )}

      {rows.length === 0 ? (
        <Panel gap="3" pad="md">
          {payees.isPending ? (
            <SkeletonRows rows={3} />
          ) : (
            <Text as="p" tone="muted">
              {t('payee.list.empty')}
            </Text>
          )}
          {payees.isPending ? null : (
            <Link
              to="/manage/payees/new"
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {t('payee.list.newPayee')}
            </Link>
          )}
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
