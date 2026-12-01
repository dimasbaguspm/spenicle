import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { Archive, ArchiveRestore, ChartLine, Pencil } from 'lucide-react'

import type { Account } from '@/api/types'
import { PageHeader } from '@/components/primitives/page-header'
import { useAccounts, usePatchAccount } from '@/hooks/queries/use-accounts'
import { useReconcileEntries } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePayees } from '@/hooks/queries/use-payees'
import { useEntryMovements } from '@/hooks/use-entry-movements'
import { useMoney } from '@/hooks/use-money'

import { formatMoney } from '@/lib/money'
import { absent } from '@/lib/text'
import { DetailHeading } from '@/components/primitives'
import {
  EntryMovements,
  ReconcileDialog,
  ReconcileToolbar,
  accountIndex,
  allTicked,
  isReversalPair,
  reconcileShift,
  toggleTicked,
  tours,
} from '@/modules'

/**
 * The audit gap is a subtraction, and unmatched spending is negative, so the caption says which way
 * the gap runs instead of printing a minus sign a reader has to decode: everything ticked but a few
 * expenses is not "0 to audit", it is money the book holds that no statement has matched yet.
 */
function auditCaption(account: Account, units: number): string {
  const gap = BigInt(account.base_amount_minor) - BigInt(account.reconciled_minor)
  const figure = formatMoney((gap < 0n ? -gap : gap).toString(), units).toDisplay()
  const reconciled = formatMoney(account.reconciled_minor, units).toDisplay()
  const state = gap < 0n ? `${figure} ticked beyond the book` : `${figure} still to audit`

  return `${reconciled} reconciled, ${state}`
}

/**
 * One account's movements, narrowed the way the register is narrowed: the account is pinned by
 * the route, the rest comes from the URL, and every row carries the balance it left behind.
 */
export function AccountDetailPage() {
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
        tour={tours.accounts}
        items={[
          { label: 'Manage', to: '/manage' },
          { label: 'Accounts', to: '/manage/accounts' },
        ]}
        title={account?.name ?? absent}
        subtitle="Movements, and the balance the postings leave."
        action={
          <DetailHeading
            figure={
              account === undefined
                ? absent
                : formatMoney(account.base_amount_minor, money.scale.units).toDisplay(
                    money.scale.currency,
                  )
            }
            caption={account === undefined ? absent : auditCaption(account, money.scale.units)}
            actions={[
              {
                key: 'analytics',
                label: 'Analytics',
                icon: ChartLine,
                to: '/manage/accounts/$ref/analytics',
                params: { ref },
              },
              {
                key: 'edit',
                label: 'Edit',
                icon: Pencil,
                to: '/manage/accounts/$ref/edit',
                params: { ref },
              },
              {
                key: 'archive',
                label: account?.archived === true ? 'Restore' : 'Archive',
                icon: account?.archived === true ? ArchiveRestore : Archive,
                pending: patchAccount.isPending,
                onSelect: () => {
                  patchAccount.mutate({ ref, body: { archived: account?.archived !== true } })
                },
              },
            ]}
          />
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
