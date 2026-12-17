import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { DebounceForm, TextField } from '@/shared/ui/primitives/form'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePayeePages } from '../queries'
import { cn } from '@/shared/lib/cn'
import { PayeeList } from '../components/payee-list'
import { payeeRows } from '../model/row'
import { usePayeesCopy } from '../copy'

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
