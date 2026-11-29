import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { ChartLine, Pencil } from 'lucide-react'

import { Button, buttonStyles } from '@/components/primitives/button'
import { Dialog } from '@/components/primitives/dialog'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { useAccounts } from '@/hooks/queries/use-accounts'
import { useReconcileEntries } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePayees } from '@/hooks/queries/use-payees'
import { useEntryMovements } from '@/hooks/use-entry-movements'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { formatMoney, type MoneyScale } from '@/lib/money'
import { absent } from '@/lib/text'
import { accountIndex, EntryMovements } from '@/modules'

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
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set<string>())
  const [ask, setAsk] = useState<boolean>()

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
          <div className="flex flex-wrap items-end gap-4">
            <Figure label="Book" minor={account?.base_amount_minor} scale={money.scale} />
            <Figure label="Reconciled" minor={account?.reconciled_minor} scale={money.scale} />
            <Figure
              label="Unreconciled"
              minor={
                account === undefined
                  ? undefined
                  : (
                      BigInt(account.base_amount_minor) - BigInt(account.reconciled_minor)
                    ).toString()
              }
              scale={money.scale}
            />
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
          toolbar:
            selected.size === 0 ? null : (
              <Panel className="flex flex-wrap items-center justify-between gap-3 p-4">
                <Text as="p" tone="caption" className="text-text-muted">
                  {selected.size} selected
                </Text>
                <div className="flex flex-wrap items-center gap-2">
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
                  <Button
                    tone="ghost"
                    size="sm"
                    onClick={() => {
                      setSelected(new Set<string>())
                    }}
                  >
                    Clear
                  </Button>
                </div>
              </Panel>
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
            ? `Reconcile ${String(selected.size)} ${selected.size === 1 ? 'entry' : 'entries'}?`
            : `Unreconcile ${String(selected.size)} ${selected.size === 1 ? 'entry' : 'entries'}?`
        }
        description={
          ask === true
            ? 'Reconciling ties these rows to the statement they were paid from. The journal records one line per row and no posting is touched.'
            : 'These rows go back to unaudited. Their postings and the balance stay exactly as they are.'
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
            {ask === true ? 'Reconcile' : 'Unreconcile'}
          </Button>
        }
      >
        <div className="space-y-2">
          <Text as="p" tone="caption" className="text-text-faint">
            {`${account?.name ?? 'This account'} keeps its balance: ${
              account === undefined
                ? absent
                : formatMoney(account.base_amount_minor, money.scale.units).toDisplay(
                    money.scale.currency,
                  )
            } ${ask === true ? 'after reconciling' : 'after taking the tick back'}.`}
          </Text>
          <Text as="p" tone="caption" className="text-text-faint">
            {selected.size === 0
              ? ''
              : `${String(selected.size)} ${selected.size === 1 ? 'row' : 'rows'} in this batch.`}
          </Text>
        </div>
      </Dialog>
    </div>
  )
}

/** One of the three balances an account answers with, in the same figure the register writes. */
function Figure({
  label,
  minor,
  scale,
}: {
  label: string
  minor: string | undefined
  scale: MoneyScale
}) {
  return (
    <div className="space-y-0.5 text-right">
      <Text as="p" tone="caption" className="text-text-faint">
        {label}
      </Text>
      <Text as="p" tone="figure" className="text-base">
        {minor === undefined ? absent : formatMoney(minor, scale.units).toDisplay(scale.currency)}
      </Text>
    </div>
  )
}
