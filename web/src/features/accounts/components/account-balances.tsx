import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import type { Account } from '@/shared/api/types'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Panel } from '@/shared/ui/primitives/panel'
import { BalanceValue } from '@/shared/ui/primitives/balance-value'
import { Text } from '@/shared/ui/primitives/text'
import { useBalanceVisibility } from '@/app/providers'
import { formatMoney, sumMinor, type MoneyScale } from '@/shared/lib/money'

import { resolveAppearance, AppearanceTile } from '@/features/appearance'

import {
  accountKindLabel,
  categoryGroups,
  moneyGroups,
  type AccountScope,
} from '@/shared/lib/account'

/** One screen per scope: a money row and a category row do not open the same page. */
const detailPath = {
  money: '/manage/accounts/$ref',
  category: '/manage/categories/$ref',
} as const

/**
 * Every account of one scope, grouped the way accounting groups them, with its balance and its
 * total. A category is an account too, so the two screens differ in the groups they ask for, not
 * in the list that draws them.
 *
 * The rows are the register's rows: the same uppercase column strip, the same grid, the same
 * hover, so a list of accounts reads like a list of entries.
 */
export function AccountBalances({
  accounts,
  scale,
  scope,
}: {
  accounts: readonly Account[]
  scale: MoneyScale
  scope: AccountScope
}) {
  const { t } = useTranslation()
  const { hidden } = useBalanceVisibility()
  const mask = hidden && scope === 'money'
  const groups = scope === 'category' ? categoryGroups : moneyGroups

  // A category is a purpose, not a balance: "what money was for" reads as the magnitude that moved,
  // so neither side wears a minus. A money account keeps its ledger sign — a card really is owed.
  const figure = (minor: string) =>
    scope === 'category'
      ? formatMoney(minor, scale.units).absolute().toDisplay()
      : formatMoney(minor, scale.units).toDisplay()

  return (
    <div className="space-y-6">
      {groups.map((group) => {
        const held = accounts.filter((account) => account.kind === group.kind)
        if (held.length === 0) {
          return null
        }

        const total = figure(sumMinor(held.map((account) => account.base_amount_minor)))

        return (
          <Panel key={group.kind}>
            <div className="flex items-baseline justify-between gap-4 px-5 py-4 sm:px-6">
              <Text as="p" tone="section">
                {t(group.key)}
              </Text>
              <Text as="p" tone="figure" className="text-text-muted text-xs">
                <BalanceValue value={total} hidden={mask} />
              </Text>
            </div>

            <div className="text-text-faint border-border hidden items-center gap-3 border-t px-6 py-2.5 text-[0.5625rem] tracking-[0.16em] uppercase sm:flex">
              <span className="min-w-0 flex-1">{t('account.balances.account')}</span>
              <span className="w-24 shrink-0">{t('account.balances.kind')}</span>
              <span className="w-32 shrink-0 text-right">{t('account.balances.balance')}</span>
            </div>

            <List>
              {held.map((account) => (
                <ListItem key={account.ref} className="border-border/70 border-t first:border-t-0">
                  <Link
                    to={detailPath[scope]}
                    params={{ ref: account.ref }}
                    className="hover:bg-surface-raised/60 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 text-sm transition-colors sm:grid-cols-[minmax(0,1fr)_6rem_8rem] sm:px-6"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <AppearanceTile
                        value={resolveAppearance(account.metadata, {
                          entity: 'account',
                          kind: account.kind,
                          seed: account.ref,
                        })}
                        name={account.name}
                        size="sm"
                      />
                      <span className="text-text min-w-0 truncate">
                        {account.name}
                        {account.parent_ref === undefined ? null : (
                          <Text as="span" tone="caption" className="text-text-faint ml-2">
                            {t('account.balances.subAccount')}
                          </Text>
                        )}
                      </span>
                    </span>
                    <span className="hidden min-w-0 sm:block">
                      <span className="text-text-muted border-border inline-block max-w-full truncate rounded-full border px-2 py-0.5 text-[0.625rem] tracking-[0.12em] uppercase">
                        {accountKindLabel(account.kind, t)}
                      </span>
                    </span>
                    <Text as="span" tone="figure" className="text-right">
                      <BalanceValue value={figure(account.base_amount_minor)} hidden={mask} />
                    </Text>
                  </Link>
                </ListItem>
              ))}
            </List>
          </Panel>
        )
      })}
    </div>
  )
}
