import { Link } from '@tanstack/react-router'
import { useApiError } from '@/shared/hooks/use-api-error'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { DebounceForm, TextField } from '@/shared/ui/primitives/form'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { useMeta } from '@/shared/hooks/use-meta'
import { useRecurring } from '../queries'
import { useMoney } from '@/shared/hooks/use-money'
import { cn } from '@/shared/lib/cn'
import { RecurringList } from '../components/recurring-list'
import { useRecurringListCopy } from '../copy'
import { recurringRow } from '../model/row'

/**
 * What repeats, soonest first. The list searches and the list links: creating, correcting and
 * pausing a rule each have a page of their own, because a schedule deserves a deliberate change.
 */
export function RecurringPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useRecurringListCopy()
  const [query, setQuery] = useState('')
  const rules = useRecurring({
    limit: 200,
    ...(query.trim() === '' ? {} : { query: query.trim() }),
  })
  const meta = useMeta()
  const money = useMoney()

  const accounts = meta.data?.accounts ?? []
  const payees = meta.data?.payees ?? []
  const rows = (rules.data?.recurring ?? []).map((rule) =>
    recurringRow(rule, payees, accounts, money.scale, t),
  )

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            to="/manage/recurring/new"
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('credential.newRule')}
          </Link>
        }
      />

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
            placeholder={t('recurring.list.search')}
          />
        )}
      </DebounceForm>

      {rules.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(rules.error)}
        </Text>
      )}

      {rows.length === 0 ? (
        <Panel gap="3" pad="md">
          {rules.isPending ? (
            <SkeletonRows rows={3} />
          ) : (
            <Text as="p" tone="muted">
              {t('recurring.list.empty')}
            </Text>
          )}
          {rules.isPending ? null : (
            <Link
              to="/manage/recurring/new"
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {t('credential.newRule')}
            </Link>
          )}
        </Panel>
      ) : (
        <Panel>
          <RecurringList rows={rows} />
        </Panel>
      )}
    </div>
  )
}
