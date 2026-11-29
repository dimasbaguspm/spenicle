import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { ChartLine, Pencil } from 'lucide-react'

import type { Account } from '@/api/types'
import { Button, buttonStyles } from '@/components/primitives/button'
import { Dialog } from '@/components/primitives/dialog'
import { PageHeader } from '@/components/primitives/page-header'
import { Text } from '@/components/primitives/text'
import { useAccounts, usePatchAccount } from '@/hooks/queries/use-accounts'
import { useReconcileEntries } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePayees } from '@/hooks/queries/use-payees'
import { useEntryMovements } from '@/hooks/use-entry-movements'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { absent } from '@/lib/text'
import { ArchiveToggle } from '@/components/ui'
import { accountIndex, EntryMovements, isReversalPair, ReconcileBox } from '@/modules'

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

  const rows = movements.rows
  const tickable = rows.filter((entry) => !isReversalPair(entry))
  const allSelected = tickable.length > 0 && tickable.every((entry) => selected.has(entry.ref))

  const toggleAll = () => {
    setSelected(allSelected ? new Set<string>() : new Set(tickable.map((entry) => entry.ref)))
  }

  // the reconciled balance moves by the postings of the rows whose state actually changes; a
  // reversal pair counts on neither side, so ticking one of its rows moves nothing
  const shift = (target: boolean): bigint => {
    let total = 0n

    for (const entry of tickable) {
      if (!selected.has(entry.ref) || (entry.reconciled_at !== undefined) === target) {
        continue
      }

      const posting = (entry.postings ?? []).find((row) => row.account_ref === ref)
      const amount = BigInt(posting?.base_amount_minor ?? '0')
      total += target ? amount : -amount
    }

    return total
  }

  const reconciledBefore = BigInt(account?.reconciled_minor ?? '0')
  const reconciledAfter = reconciledBefore + shift(ask === true)

  const toggle = (entryRef: string) => {
    setSelected((previous) => {
      const next = new Set(previous)

      if (next.has(entryRef)) {
        next.delete(entryRef)
      } else {
        next.add(entryRef)
      }

      return next
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        items={[
          { label: 'Manage', to: '/manage' },
          { label: 'Accounts', to: '/manage/accounts' },
        ]}
        title={account?.name ?? absent}
        subtitle="Movements, and the balance the postings leave."
        action={
          <div className="flex w-full flex-col items-start gap-1.5 sm:w-auto sm:items-end">
            <Text as="p" tone="figure" className="text-2xl">
              {account === undefined
                ? absent
                : formatMoney(account.base_amount_minor, money.scale.units).toDisplay(
                    money.scale.currency,
                  )}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {account === undefined ? absent : auditCaption(account, money.scale.units)}
            </Text>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <Link
                to="/manage/accounts/$ref/analytics"
                params={{ ref }}
                className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}
              >
                <ChartLine className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
                Analytics
              </Link>
              <Link
                to="/manage/accounts/$ref/edit"
                params={{ ref }}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                <Pencil className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
                Edit
              </Link>
              <ArchiveToggle
                archived={account?.archived === true}
                pending={patchAccount.isPending}
                onToggle={() => {
                  patchAccount.mutate({ ref, body: { archived: account?.archived !== true } })
                }}
              />
            </div>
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
              <div className="border-border-strong bg-surface-raised flex flex-wrap items-center gap-2 rounded-full border px-3 py-1.5 shadow-xl">
                <span className="sm:hidden">
                  <ReconcileBox
                    reconciled={allSelected}
                    label={allSelected ? 'Untick every loaded row' : 'Tick every loaded row'}
                    onToggle={toggleAll}
                  />
                </span>
                <Text as="p" tone="caption" className="text-text-muted px-1">
                  {selected.size} selected
                </Text>
                <Button
                  tone="quiet"
                  size="sm"
                  onClick={() => {
                    setAsk(true)
                  }}
                >
                  Reconcile
                </Button>
                <Button
                  tone="quiet"
                  size="sm"
                  onClick={() => {
                    setAsk(false)
                  }}
                >
                  Unreconcile
                </Button>
              </div>
            ),
        }}
      />

      <Dialog
        open={ask !== undefined}
        onOpenChange={(open) => {
          if (!open) {
            setAsk(undefined)
          }
        }}
        trigger={<span className="hidden" />}
        title={
          ask === true
            ? `Tick ${String(selected.size)} ${selected.size === 1 ? 'row' : 'rows'} off?`
            : `Untick ${String(selected.size)} ${selected.size === 1 ? 'row' : 'rows'}?`
        }
        description={
          ask === true
            ? 'These rows have been matched against the statement. The money does not move: not one posting changes.'
            : 'These rows go back into the audit queue. The money does not move: not one posting changes.'
        }
        footer={
          <Button
            tone={ask === true ? 'primary' : 'quiet'}
            size="sm"
            loading={batch.isPending}
            onClick={() => {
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
          >
            {ask === true ? `Tick ${String(selected.size)} off` : 'Untick'}
          </Button>
        }
      >
        <dl className="border-border divide-border grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 divide-y">
          <dt className="text-text-faint py-2 text-xs">Reconciled</dt>
          <dd className="text-right py-2">
            <Text as="span" tone="figure" className="text-text-muted text-xs">
              {formatMoney(reconciledBefore.toString(), money.scale.units).toDisplay()}
            </Text>
            <span className="text-text-faint px-2 text-xs">to</span>
            <Text as="span" tone="figure" className="text-success text-sm">
              {formatMoney(reconciledAfter.toString(), money.scale.units).toDisplay()}
            </Text>
          </dd>
          <dt className="text-text-faint py-2 text-xs">Book</dt>
          <dd className="text-right py-2">
            <Text as="span" tone="figure" className="text-text-muted text-xs">
              {account === undefined
                ? absent
                : formatMoney(account.base_amount_minor, money.scale.units).toDisplay()}
              <span className="text-text-faint pl-2">unchanged</span>
            </Text>
          </dd>
        </dl>
      </Dialog>
    </div>
  )
}
