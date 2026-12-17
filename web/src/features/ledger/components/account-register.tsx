import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Entry } from '@/shared/api/types'
import { Icon } from '@/shared/ui/primitives/icon'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { BalanceValue } from '@/shared/ui/primitives/balance-value'
import { Text } from '@/shared/ui/primitives/text'
import { useBalanceVisibility } from '@/app/providers'
import { Time } from '@/shared/ui/primitives/time'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'
import { kindIcon, type AccountIndex } from '@/shared/lib/account'

import { EntryAmount } from './entry-amount'
import { EntrySource } from './entry-source'
import { ReconcileBox, ReconciledMark } from '@/shared/ui/primitives/reconcile-box'
import { entryRow, isReversalPair } from '../model/row'

/** The category column earns its width on an account page; a category's own page would repeat it. */
const withCategory = 'sm:grid-cols-[5.5rem_minmax(0,1fr)_8rem_7rem_8rem]'
const withoutCategory = 'sm:grid-cols-[5.5rem_minmax(0,1fr)_7rem_8rem]'
const tickedWithCategory =
  'grid-cols-[1.5rem_minmax(0,1fr)_auto] sm:grid-cols-[1.5rem_5.5rem_minmax(0,1fr)_8rem_7rem_8rem]'
const tickedWithoutCategory =
  'grid-cols-[1.5rem_minmax(0,1fr)_auto] sm:grid-cols-[1.5rem_5.5rem_minmax(0,1fr)_7rem_8rem]'

/**
 * One account's register: the entries that moved through it, with the balance it held after
 * each. `with_balance=true` is what the API answers only for exactly one account, so this table
 * exists only here.
 */
export function AccountRegister({
  entries,
  accounts,
  scale,
  hideCategory = false,
  focus,
  selected,
  onSelect,
  onSelectAll,
  maskBalances = true,
}: {
  entries: readonly Entry[]
  accounts: AccountIndex
  scale: MoneyScale
  hideCategory?: boolean | undefined
  /** the account this page is about: a transfer reads from here to the other money leg */
  focus?: string | undefined
  /** given only on an account page: a statement is reconciled against one account at a time */
  selected?: ReadonlySet<string> | undefined
  onSelect?: ((ref: string) => void) | undefined
  onSelectAll?: (() => void) | undefined
  maskBalances?: boolean | undefined
}) {
  const { t } = useTranslation()
  const { hidden } = useBalanceVisibility()
  const masked = hidden && maskBalances
  const selecting = selected !== undefined && onSelect !== undefined
  const tickable = entries.filter((entry) => !isReversalPair(entry))
  const allSelected =
    selecting && tickable.length > 0 && tickable.every((entry) => selected.has(entry.ref))
  const [column, setColumn] = useState<'book' | 'reconciled'>('book')
  const grid = selecting
    ? hideCategory
      ? tickedWithoutCategory
      : tickedWithCategory
    : hideCategory
      ? withoutCategory
      : withCategory

  return (
    <>
      <div
        className={cn(
          'text-text-faint border-border items-center gap-x-3 border-t px-4 py-2 text-[0.5625rem] tracking-[0.16em] uppercase sm:grid sm:px-6 sm:py-2.5',
          selecting ? 'flex' : 'hidden sm:grid',
          grid,
        )}
      >
        {selecting ? (
          <span className="flex shrink-0 items-center gap-2">
            <ReconcileBox
              reconciled={allSelected}
              label={allSelected ? t('entry.register.untickAll') : t('entry.register.tickAll')}
              onToggle={() => {
                onSelectAll?.()
              }}
            />
            <span className="sm:hidden">{t('entry.register.all')}</span>
          </span>
        ) : null}
        <span className="hidden sm:order-1 sm:block">{t('entry.register.day')}</span>
        <span className="hidden min-w-0 sm:order-2 sm:block">{t('entry.register.entry')}</span>
        {hideCategory ? null : (
          <span className="hidden sm:order-3 sm:block">{t('entry.register.category')}</span>
        )}
        <span className="hidden text-right sm:order-4 sm:block">
          {t('entry.register.amount', { currency: scale.currency })}
        </span>
        <button
          type="button"
          aria-pressed={column === 'reconciled'}
          onClick={() => {
            setColumn(column === 'book' ? 'reconciled' : 'book')
          }}
          className="hover:text-text hidden text-right uppercase transition-colors sm:order-5 sm:block"
        >
          {column === 'book' ? t('entry.register.balance') : t('entry.register.reconciled')}
        </button>
      </div>
      <List variant="divided">
        {entries.map((entry) => {
          const row = entryRow(entry, accounts, scale, focus)
          const running =
            column === 'book' ? entry.running_balance_minor : entry.reconciled_balance_minor
          const balance =
            running === undefined ? undefined : formatMoney(running, scale.units).toDisplay()

          return (
            <ListItem key={row.ref}>
              <Link
                {...deeplink.entry(row.ref)}
                className={cn(
                  'hover:bg-surface-raised/60 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 text-sm transition-colors sm:px-6',
                  grid,
                )}
              >
                {selecting ? (
                  row.isPair ? (
                    <span className="row-span-2 sm:row-span-1" aria-hidden="true" />
                  ) : (
                    <span className="row-span-2 flex items-center sm:row-span-1">
                      <ReconcileBox
                        reconciled={selected.has(row.ref)}
                        onToggle={() => {
                          onSelect(row.ref)
                        }}
                      />
                    </span>
                  )
                ) : null}
                <span className="text-text order-1 flex min-w-0 items-center gap-1.5 sm:order-2">
                  <Icon as={kindIcon(row.kind)} size="xs" variant="muted" />
                  <EntrySource source={row.source} />
                  <span className="block truncate">{row.title}</span>
                  {row.isReconciled ? <ReconciledMark /> : null}
                </span>
                <EntryAmount row={row} className="order-2 text-right sm:order-4" />
                <span className="order-3 col-span-2 flex min-w-0 items-center gap-2 sm:contents">
                  <Text
                    as="span"
                    tone="figure"
                    className="text-text-faint shrink-0 text-xs sm:order-1"
                  >
                    <Time dateTime={row.iso}>{row.day}</Time>
                  </Text>
                  {hideCategory ? null : (
                    <span className="text-text-muted border-border inline-block max-w-full truncate rounded-full border px-2 py-0.5 text-[0.6875rem] sm:order-3 sm:justify-self-start">
                      {row.counterparty === '' ? (
                        row.category
                      ) : (
                        <span className="flex items-center gap-1">
                          <span className="min-w-0 truncate">
                            {row.outgoing ? row.account : row.counterparty}
                          </span>
                          <ArrowRight
                            className="size-3 shrink-0"
                            aria-hidden="true"
                            strokeWidth={1.75}
                          />
                          <span className="min-w-0 truncate">
                            {row.outgoing ? row.counterparty : row.account}
                          </span>
                        </span>
                      )}
                    </span>
                  )}
                </span>
                <Text
                  as="span"
                  tone="figure"
                  className="text-text-faint col-span-2 order-4 hidden text-right text-xs sm:order-5 sm:col-span-1 sm:block"
                >
                  {balance === undefined ? null : <BalanceValue value={balance} hidden={masked} />}
                </Text>
              </Link>
            </ListItem>
          )
        })}
      </List>
    </>
  )
}
