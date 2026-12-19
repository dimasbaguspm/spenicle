import { useTranslation } from 'react-i18next'

import { Anchor } from '@/shared/ui/primitives/anchor'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import type { MoneyScale } from '@/shared/lib/money'

import { displayMinor, percentLabel, type CategoryMover } from '../model/reports'

/** The categories that moved most against the previous window, with direction and size. */
export function CategoryMovers({
  movers,
  scale,
  kind,
}: {
  movers: readonly CategoryMover[]
  scale: MoneyScale
  kind: 'expense' | 'income'
}) {
  const { t } = useTranslation()

  if (movers.length === 0) {
    return (
      <Text as="p" tone="muted">
        {t('analytics.report.noMovers')}
      </Text>
    )
  }

  return (
    <List variant="divided">
      {movers.map((row) => {
        const delta = BigInt(row.delta)
        const tone =
          kind === 'expense'
            ? delta > 0n
              ? 'text-danger'
              : 'text-success'
            : delta > 0n
              ? 'text-success'
              : 'text-danger'

        return (
          <ListItem key={row.ref} className="flex items-start justify-between gap-4 py-2.5">
            <div className="min-w-0 space-y-0.5">
              <Text as="p" tone="body" className="truncate text-sm">
                <Anchor {...deeplink.category(row.ref)}>{row.name}</Anchor>
              </Text>
              <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
                {t('analytics.report.vsPreviousAmount', {
                  current: displayMinor(row.current, scale),
                  previous: displayMinor(row.previous, scale),
                })}
              </Text>
            </div>
            <div className="shrink-0 text-right">
              <Text as="p" tone="figure" className={`text-xs ${tone}`}>
                {delta > 0n ? '+' : ''}
                {displayMinor(row.delta, scale)}
              </Text>
              {row.share === null ? null : (
                <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
                  {percentLabel(row.share)}
                </Text>
              )}
            </div>
          </ListItem>
        )
      })}
    </List>
  )
}
