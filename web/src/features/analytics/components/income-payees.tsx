import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useApiError } from '@/shared/hooks/use-api-error'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import type { MoneyScale } from '@/shared/lib/money'

import type { AnalyticsQuery } from '../model/filters'
import { absMinor, displayMinor } from '../model/reports'
import { usePayees } from '../queries'

export function IncomePayees({ query, scale }: { query: AnalyticsQuery; scale: MoneyScale }) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const payees = usePayees(query)
  const rows = (payees.data?.payees ?? [])
    .filter((row) => BigInt(row.income_minor) !== 0n)
    .toSorted((left, right) => Number(BigInt(right.income_minor) - BigInt(left.income_minor)))
    .slice(0, 8)

  if (payees.data === undefined) {
    return (
      <Text as="p" tone="muted">
        {payees.error === null ? t('analytics.reading') : apiError(payees.error)}
      </Text>
    )
  }

  if (rows.length === 0) {
    return (
      <Text as="p" tone="muted">
        {t('analytics.income.empty')}
      </Text>
    )
  }

  return (
    <List variant="divided">
      {rows.map((row, index) => {
        const name = row.payee_name?.trim() || t('analytics.merchants.noPayee')
        const label =
          row.payee_ref === undefined ? (
            <span className="block truncate">{name}</span>
          ) : (
            <Link
              {...deeplink.payeeAnalytics(row.payee_ref)}
              className="hover:text-accent block truncate underline-offset-4 hover:underline"
            >
              {name}
            </Link>
          )

        return (
          <ListItem
            key={row.payee_ref ?? `unnamed-${String(index)}`}
            className="flex items-start justify-between gap-4 py-2.5"
          >
            <div className="min-w-0 space-y-0.5">
              <Text as="p" tone="body" className="text-sm">
                {label}
              </Text>
              <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
                {t('analytics.report.entries', { count: row.income_entries })}
              </Text>
            </div>
            <Text as="span" tone="figure" className="text-text shrink-0 text-xs">
              {displayMinor(absMinor(row.income_minor), scale)}
            </Text>
          </ListItem>
        )
      })}
    </List>
  )
}
