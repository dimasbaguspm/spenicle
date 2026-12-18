import { Link } from '@tanstack/react-router'
import { useApiError } from '@/shared/hooks/use-api-error'
import { Plus, Repeat, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { SegmentGroup } from '@/shared/ui/primitives/segment-group'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { useDebounced } from '@/shared/ui/primitives/form/use-debounced'
import { useMeta } from '@/shared/hooks/use-meta'
import { useRecurring } from '../queries'
import { useMoney } from '@/shared/hooks/use-money'
import { cn } from '@/shared/lib/cn'
import { RecurringList } from '../components/recurring-list'
import { useRecurringListCopy } from '../copy'
import { recurringRow } from '../model/row'

type StatusFilter = 'all' | 'active' | 'paused' | 'ended'

/**
 * What repeats, soonest first. One toolbar narrows by payee and state, the list reads each plan
 * as a card on a phone and a table on a desk, and every plan has its own page for deliberate edits.
 */
export function RecurringPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useRecurringListCopy()
  const [needle, setNeedle] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  useDebounced(
    needle,
    (next) => {
      setQuery(next.trim())
    },
    250,
  )

  const rules = useRecurring({
    limit: 200,
    ...(query === '' ? {} : { query }),
  })
  const meta = useMeta()
  const money = useMoney()

  const accounts = meta.data?.accounts ?? []
  const payees = meta.data?.payees ?? []
  const rawRules = rules.data?.recurring ?? []
  const allRows = rawRules.map((rule) => ({
    state: rule.state,
    row: recurringRow(rule, payees, accounts, money.scale, t),
  }))
  const counts = {
    all: allRows.length,
    active: allRows.filter((item) => item.state === 'active').length,
    paused: allRows.filter((item) => item.state === 'paused').length,
    ended: allRows.filter((item) => item.state === 'ended').length,
  }
  const rows = (status === 'all' ? allRows : allRows.filter((item) => item.state === status)).map(
    (item) => item.row,
  )
  const tabs: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: t('recurring.list.statusAll', { count: counts.all }) },
    { value: 'active', label: t('recurring.list.statusActive', { count: counts.active }) },
    { value: 'paused', label: t('recurring.list.statusPaused', { count: counts.paused }) },
    { value: 'ended', label: t('recurring.list.statusEnded', { count: counts.ended }) },
  ]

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

      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search
              className="text-text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
              strokeWidth={1.75}
            />
            <TextInput
              value={needle}
              aria-label={t('recurring.list.search')}
              placeholder={t('recurring.list.search')}
              className="h-10 pl-9"
              onChange={(event) => {
                setNeedle(event.target.value)
              }}
            />
          </div>
          <div className="tab-strip -mx-4 min-w-0 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0">
            <SegmentGroup
              value={status}
              options={tabs}
              onValueChange={(next) => {
                setStatus(next === 'active' || next === 'paused' || next === 'ended' ? next : 'all')
              }}
            />
          </div>
        </div>

        {rules.error === null ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {apiError(rules.error)}
          </Text>
        )}
      </div>

      {rules.isPending ? (
        <Panel>
          <SkeletonRows rows={3} />
        </Panel>
      ) : rows.length === 0 ? (
        <Panel className="space-y-3 p-5 sm:p-6">
          <span className="border-border bg-surface-sunken text-accent flex size-10 items-center justify-center rounded-lg border">
            <Repeat className="size-4" aria-hidden="true" strokeWidth={1.75} />
          </span>
          <Text as="p" tone="muted">
            {query !== '' || status !== 'all'
              ? t('recurring.list.emptyFiltered')
              : t('recurring.list.empty')}
          </Text>
          <Link
            to="/manage/recurring/new"
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('credential.newRule')}
          </Link>
        </Panel>
      ) : (
        <Panel>
          <RecurringList rows={rows} />
        </Panel>
      )}
    </div>
  )
}
