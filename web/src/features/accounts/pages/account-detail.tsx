import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { useAccounts, usePatchAccount } from '../queries'
import {
  useReconcileEntries,
  useReclassifyEntries,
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
import { AuditFigures } from '../components/audit-figures'
import { CreditStates } from '../components/credit-states'
import { AppearanceTile, resolveAppearance } from '@/features/appearance'
import { ReconcileDialog } from '../components/reconcile-dialog'
import { ReconcileToolbar } from '../components/reconcile-toolbar'
import { useAccountDetailCopy } from '../copy'
import { accountKindLabel, accountIndex } from '@/shared/lib/account'
import { allTicked, reconcileShift, toggleTicked } from '../model/selection'
import { auditSummary } from '../model/heading'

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
  const reclassify = useReclassifyEntries()
  const patchAccount = usePatchAccount()
  const categories = accounts.filter(
    (row) =>
      (row.kind === 'expense' || row.kind === 'income') && row.archived !== true && row.ref !== ref,
  )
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

  const audit = account === undefined ? undefined : auditSummary(account, money.scale.units)
  const kindLabel = accountKindLabel(account?.kind, t)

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
          <AccountHeadingActions
            accountRef={ref}
            eyebrow={
              account === undefined ? absent : `${t('account.detail.balance')} · ${kindLabel}`
            }
            figure={account === undefined ? absent : money.figure(account.base_amount_minor)}
            summary={audit === undefined ? undefined : <AuditFigures summary={audit} />}
            archived={account?.archived === true}
            pending={patchAccount.isPending}
            onArchive={(archived) => {
              patchAccount.mutate({ ref, body: { archived } })
            }}
          />
        }
      />

      {account === undefined ||
      (account.kind !== 'asset' && account.kind !== 'liability') ? null : (
        <CreditStates account={account} scale={money.scale} />
      )}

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
                categories={categories}
                reclassifying={reclassify.isPending}
                onReclassify={(categoryRef) => {
                  reclassify.mutate(
                    { refs: [...selected], categoryRef },
                    { onSuccess: () => setSelected(new Set<string>()) },
                  )
                }}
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
