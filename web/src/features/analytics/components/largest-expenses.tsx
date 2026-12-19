import { useTranslation } from 'react-i18next'

import type { TopExpense } from '@/shared/api/types'
import { Anchor, RefAnchor } from '@/shared/ui/primitives/anchor'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { deeplink } from '@/shared/lib/deeplink'
import type { MoneyScale } from '@/shared/lib/money'

import { displayMinor } from '../model/reports'

/** The biggest single expenses, with payee/category and entry anchors. */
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
        const payeeName = expense.payee_name?.trim() ?? ''
        const categoryName = expense.category_name?.trim() ?? ''
        const payeeRef = expense.payee_ref
        const categoryRef = expense.category_ref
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
              {payeeName !== '' && payeeRef !== undefined ? (
                <Anchor {...deeplink.payee(payeeRef)} className="block truncate text-sm">
                  {payeeName}
                </Anchor>
              ) : categoryName !== '' && categoryRef !== undefined ? (
                <Anchor {...deeplink.category(categoryRef)} className="block truncate text-sm">
                  {categoryName}
                </Anchor>
              ) : (
                <Text as="p" tone="body" className="truncate text-sm">
                  {payeeName || categoryName || '—'}
                </Text>
              )}
              <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
                {formatDate(expense.occurred_on, DateFormat.Day)}
                {' · '}
                <RefAnchor
                  to="/ledger/$ref"
                  value={expense.entry_ref}
                  className="text-[0.6875rem]"
                />
                {payeeName !== '' && categoryName !== '' ? (
                  <>
                    {' · '}
                    {categoryRef === undefined ? (
                      categoryName
                    ) : (
                      <Anchor {...deeplink.category(categoryRef)}>{categoryName}</Anchor>
                    )}
                  </>
                ) : null}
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
