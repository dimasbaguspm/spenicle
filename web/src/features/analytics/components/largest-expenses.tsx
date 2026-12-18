import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import type { TopExpense } from '@/shared/api/types'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { deeplink } from '@/shared/lib/deeplink'
import type { MoneyScale } from '@/shared/lib/money'

import { displayMinor } from '../model/reports'

/** The biggest single expenses, each one a link to its entry. */
export function LargestExpenses({
  expenses,
  scale,
  typical,
}: {
  expenses: readonly TopExpense[]
  scale: MoneyScale
  typical?: string | undefined
}) {
  const { t } = useTranslation()

  if (expenses.length === 0) {
    return (
      <Text as="p" tone="muted">
        {t('analytics.empty')}
      </Text>
    )
  }

  return (
    <List variant="divided">
      {expenses.map((expense) => {
        const name = expense.payee_name?.trim() || expense.category_name || '—'
        const category =
          expense.payee_name?.trim() && expense.category_name ? expense.category_name : undefined
        const multiple =
          typical === undefined || BigInt(typical) === 0n
            ? undefined
            : (Number(expense.amount_minor) / Number(typical)).toFixed(1)

        return (
          <ListItem
            key={expense.entry_ref}
            className="flex items-start justify-between gap-4 py-2.5"
          >
            <div className="min-w-0 space-y-0.5">
              <Link
                {...deeplink.entry(expense.entry_ref)}
                className="text-text hover:text-accent block truncate text-sm underline-offset-4 hover:underline"
              >
                {name}
              </Link>
              <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
                {formatDate(expense.occurred_on, DateFormat.Day)}
                {category === undefined ? '' : ` · ${category}`}
                {multiple === undefined
                  ? ''
                  : ` · ${t('analytics.habits.multiple', { value: multiple })}`}
              </Text>
            </div>
            <Text as="span" tone="figure" className="text-text shrink-0 text-xs">
              {displayMinor(expense.amount_minor, scale)}
            </Text>
          </ListItem>
        )
      })}
    </List>
  )
}
