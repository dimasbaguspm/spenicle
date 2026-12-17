import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BalanceValue } from '@/shared/ui/primitives/balance-value'
import { BalanceVisibilityToggle } from '@/shared/ui/primitives/balance-visibility-toggle'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { useBalanceVisibility } from '@/app/providers'
import { useAccounts, usePatchAccount } from '../queries'
import {
  useReconcileEntries,
  useEntryMovements,
  EntryMovements,
  isReversalPair,
} from '@/features/ledger'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePayees } from '@/features/payees'
import { useMoney } from '@/shared/hooks/use-money'

import { formatMoney } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'
import { AccountHeadingActions } from '../components/heading-actions'
import { AppearanceTile, resolveAppearance } from '@/features/appearance'
import { ReconcileDialog } from '../components/reconcile-dialog'
import { ReconcileToolbar } from '../components/reconcile-toolbar'
import { useAccountDetailCopy } from '../copy'
import { accountIndex } from '@/shared/lib/account'
import { allTicked, reconcileShift, toggleTicked } from '../model/selection'
import { auditCaption } from '../model/heading'

/**
 * The audit gap is a subtraction, and unmatched spending is negative, so the caption says which way
 * the gap runs instead of printing a minus sign a reader has to decode: everything ticked but a few
 * expenses is not "0 to audit", it is money the book holds that no statement has matched yet.
 */
/**
 * One account's movements, narrowed the way the register is narrowed: the account is pinned by
 * the route, the rest comes from the URL, and every row carries the balance it left behind.
 */
export function AccountDetailPage() {
  const { t } = useTranslation()
  const { ref } = useParams({ from: '/manage/accounts/$ref' })
  const search = useSearch({ from: '/manage/accounts/$ref' })
  const navigate = useNavigate({ from: '/manage/accounts/$ref' })
  const meta = useMeta()
  const payees = usePayees()
  const money = useMoney()
  const { hidden, toggle: toggleBalances } = useBalanceVisibility()
  const held = useAccounts({ refs: ref, limit: 1 })

  const movements = useEntryMovements({
    search,
    onChange: (next) => {
      void navigate({ search: next, replace: true })
    },
    pinned: { account: ref },
    mode: 'account',
  })

  const accounts = meta.data?.accounts ?? []
  const account = held.data?.accounts[0]
  const payeeRows = payees.data?.payees ?? []
  const copy = useAccountDetailCopy('account', account?.name ?? absent)
  const appearance =
    account === undefined
      ? undefined
      : resolveAppearance(account.metadata, {
          entity: 'account',
          kind: account.kind,
          seed: account.ref,
        })

  const batch = useReconcileEntries()
  const patchAccount = usePatchAccount()
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set<string>())
  const [ask, setAsk] = useState<boolean>()

  const candidates = movements.rows.filter((entry) => !isReversalPair(entry))
  const allSelected = allTicked(candidates, selected)

  const toggleAll = () => {
    setSelected(allSelected ? new Set<string>() : new Set(candidates.map((entry) => entry.ref)))
  }

  const reconciledBefore = BigInt(account?.reconciled_minor ?? '0')
  const reconciledAfter = reconciledBefore + reconcileShift(candidates, selected, ref, ask === true)

  const toggle = (entryRef: string) => {
    setSelected((previous) => toggleTicked(previous, [entryRef]))
  }

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        leading={
          appearance === undefined || account === undefined ? undefined : (
            <AppearanceTile value={appearance} name={account.name} size="lg" />
          )
        }
        action={
          <div className="flex w-full items-start gap-2 sm:w-auto">
            <BalanceVisibilityToggle
              hidden={hidden}
              onToggle={toggleBalances}
              className="mt-0.5 lg:hidden"
            />
            <AccountHeadingActions
              accountRef={ref}
              figure={
                account === undefined ? (
                  absent
                ) : (
                  <BalanceValue value={money.figure(account.base_amount_minor)} hidden={hidden} />
                )
              }
              caption={
                account === undefined ? absent : auditCaption(account, money.scale.units, t, hidden)
              }
              archived={account?.archived === true}
              pending={patchAccount.isPending}
              onArchive={(archived) => {
                patchAccount.mutate({ ref, body: { archived } })
              }}
            />
          </div>
        }
      />

      <EntryMovements
        mode="account"
        view={movements}
        accounts={accounts}
        payees={payeeRows}
        index={accountIndex(accounts)}
        scale={money.scale}
        selection={{
          selected,
          onSelect: toggle,
          onSelectAll: toggleAll,
          toolbar:
            selected.size === 0 ? null : (
              <ReconcileToolbar
                count={selected.size}
                allSelected={allSelected}
                onToggleAll={toggleAll}
                onAsk={setAsk}
              />
            ),
        }}
      />

      <ReconcileDialog
        ask={ask}
        count={selected.size}
        scale={money.scale}
        reconciledBefore={reconciledBefore}
        reconciledAfter={reconciledAfter}
        book={
          account === undefined
            ? ''
            : formatMoney(account.base_amount_minor, money.scale.units).toDisplay()
        }
        pending={batch.isPending}
        onConfirm={() => {
          if (ask === undefined) {
            return
          }

          batch.mutate(
            { refs: [...selected], reconciled: ask },
            {
              onSuccess: () => {
                setAsk(undefined)
                setSelected(new Set<string>())
              },
            },
          )
        }}
        onClose={() => {
          setAsk(undefined)
        }}
      />
    </div>
  )
}
