import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import type { AccountFlow } from '@/shared/api/types'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import type { MoneyScale } from '@/shared/lib/money'

import { displayMinor } from '../model/reports'

export function AccountFlowList({
  flows,
  scale,
  compare,
}: {
  flows: readonly AccountFlow[]
  scale: MoneyScale
  compare: boolean
}) {
  const { t } = useTranslation()

  if (flows.length === 0) {
    return (
      <Text as="p" tone="muted">
        {t('analytics.accounts.empty')}
      </Text>
    )
  }

  const ranked = flows.toSorted(
    (left, right) =>
      Number(BigInt(right.inflow_minor) + BigInt(right.outflow_minor)) -
      Number(BigInt(left.inflow_minor) + BigInt(left.outflow_minor)),
  )

  return (
    <List variant="divided">
      {ranked.map((flow) => {
        const movement = BigInt(flow.inflow_minor) + BigInt(flow.outflow_minor)
        const share =
          movement === 0n
            ? 0
            : Math.round((Number(BigInt(flow.inflow_minor)) / Number(movement)) * 100)
        const hasPrevious =
          compare &&
          flow.previous_net_minor !== undefined &&
          (BigInt(flow.previous_net_minor) !== 0n ||
            BigInt(flow.previous_inflow_minor ?? '0') !== 0n ||
            BigInt(flow.previous_outflow_minor ?? '0') !== 0n)

        return (
          <ListItem key={flow.account_ref} className="space-y-1.5 py-2.5">
            <div className="flex items-start justify-between gap-4">
              <Link
                {...deeplink.account(flow.account_ref)}
                className="text-text hover:text-accent min-w-0 truncate text-sm underline-offset-4 hover:underline"
              >
                {flow.account_name}
              </Link>
              <div className="shrink-0 text-right">
                <Text as="span" tone="figure" className="text-xs">
                  {displayMinor(flow.net_minor, scale)}
                </Text>
                {hasPrevious ? (
                  <Text as="p" tone="caption" className="text-text-faint text-[0.6875rem]">
                    {t('analytics.accounts.flowPrevious', {
                      value: displayMinor(flow.previous_net_minor, scale),
                    })}
                  </Text>
                ) : null}
              </div>
            </div>

            <div className="bg-surface-raised/80 flex h-[3px] gap-px overflow-hidden rounded-full">
              <span
                className="bg-feature-analytics-series-income/60 h-[3px] rounded-l-full"
                style={{ width: `${String(share)}%` }}
                aria-hidden="true"
              />
              <span className="bg-border h-[3px] flex-1 rounded-r-full" aria-hidden="true" />
            </div>

            <Text as="p" tone="caption" className="text-text-faint text-xs">
              {t('analytics.flow.inOut', {
                in: displayMinor(flow.inflow_minor, scale),
                out: displayMinor(flow.outflow_minor, scale),
              })}
            </Text>
          </ListItem>
        )
      })}
    </List>
  )
}
