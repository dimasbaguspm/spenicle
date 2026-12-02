import type { Account, Entry, Payee } from '@/api/types'
import { BreakpointTablet } from '@/components/primitives/breakpoint'
import { Button } from '@/components/primitives/button'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { EmptyState, SearchGlyph } from '@/components/primitives/empty'
import { Panel, PanelBody } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import type { MoneyScale } from '@/lib/money'
import type { AccountIndex } from '@/lib/account'

import { AccountRegister } from './account-register'
import { EntryFilterChips } from './entry-filter-chips'
import { EntryFilterRail, EntryFilterSheet } from './entry-filters'
import { EntryRegister } from './entry-register'
import type { EntrySearch } from './filters'

/** What the rows mean: an account's balance, a category's filing, or a payee's history. */
export type MovementsMode = 'account' | 'category' | 'payee'

/** Everything `useEntryMovements` derives, handed over so this file stays a drawing. */
export type EntryMovementView = {
  value: EntrySearch
  onApply: (next: EntrySearch) => void
  onClear: () => void
  rows: readonly Entry[]
  pending: boolean
  settled: boolean
  error: string | undefined
  hasNext: boolean
  fetchingNext: boolean
  onMore: () => void
}

/**
 * One page's slice of the ledger, drawn with the register's own controls. The rail is the desk's
 * fifth of the page and the sheet is the phone's; neither knows what the page is about, because the
 * pinned ref arrives already inside `value`.
 */
/** The dimensions a detail page already answers: the page is the filter, so the rail is smaller. */
const asksOwn: Record<MovementsMode, readonly (keyof EntrySearch)[]> = {
  account: ['account'],
  category: ['account', 'category'],
  payee: ['payee'],
}

export function EntryMovements({
  view,
  mode,
  accounts,
  payees,
  index,
  scale,
  selection,
}: {
  view: EntryMovementView
  mode: MovementsMode
  accounts: readonly Account[]
  payees: readonly Payee[]
  index: AccountIndex
  scale: MoneyScale
  /** given by the account page: ticking rows is a batch, so the page owns what a batch means */
  selection?:
    | {
        selected: ReadonlySet<string>
        onSelect: (ref: string) => void
        onSelectAll: () => void
        toolbar: ReactNode
      }
    | undefined
}) {
  const { t } = useTranslation()

  return (
    <div className="grid gap-6 lg:grid-cols-[20%_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <EntryFilterRail
          value={view.value}
          onApply={view.onApply}
          accounts={accounts}
          payees={payees}
          hidden={asksOwn[mode]}
          total={view.rows.length}
        />
      </aside>

      <div className="relative min-w-0 space-y-4">
        <BreakpointTablet>
          <div className="flex items-center justify-between gap-3">
            <EntryFilterSheet
              value={view.value}
              onApply={view.onApply}
              onClear={view.onClear}
              accounts={accounts}
              payees={payees}
              hidden={asksOwn[mode]}
            />
            <Text as="p" tone="caption" className="text-text-faint">
              {view.rows.length === 0
                ? t('entry.movements.nothingMatched')
                : t('entry.movements.count', { count: view.rows.length })}
            </Text>
          </div>
        </BreakpointTablet>

        <EntryFilterChips
          value={view.value}
          accounts={accounts}
          payees={payees}
          hidden={asksOwn[mode]}
          onDismiss={(key) => {
            view.onApply({ ...view.value, [key]: undefined })
          }}
          onClearAll={view.onClear}
        />

        {view.error === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {view.error}
          </Text>
        )}

        <Panel>
          {view.pending ? (
            <PanelBody gap="3" aria-hidden="true">
              <div className="bg-surface-raised/60 h-3 w-1/3 animate-pulse rounded" />
              <div className="bg-surface-raised/60 h-3 w-2/3 animate-pulse rounded" />
            </PanelBody>
          ) : null}

          {view.rows.length === 0 && view.settled ? (
            <EmptyState glyph={<SearchGlyph />} title={t('entry.movements.emptyTitle')}>
              {t('entry.movements.emptyBody')}
            </EmptyState>
          ) : null}

          {view.rows.length === 0 ? null : mode === 'payee' ? (
            <EntryRegister entries={view.rows} accounts={index} scale={scale} />
          ) : (
            <AccountRegister
              entries={view.rows}
              accounts={index}
              scale={scale}
              hideCategory={mode === 'category'}
              focus={mode === 'account' ? view.value.account : undefined}
              selected={mode === 'account' ? selection?.selected : undefined}
              onSelect={mode === 'account' ? selection?.onSelect : undefined}
              onSelectAll={mode === 'account' ? selection?.onSelectAll : undefined}
            />
          )}

          {view.hasNext ? (
            <div className="border-border flex justify-center border-t p-4">
              <Button tone="quiet" size="sm" loading={view.fetchingNext} onClick={view.onMore}>
                {t('entry.movements.loadMore')}
              </Button>
            </div>
          ) : null}
        </Panel>

        {selection === undefined ? null : (
          <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 lg:bottom-6">
            <div className="pointer-events-auto">{selection.toolbar}</div>
          </div>
        )}
      </div>
    </div>
  )
}
