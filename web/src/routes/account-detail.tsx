import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { ChartLine, Pencil } from 'lucide-react'

import { Button, buttonStyles } from '@/components/primitives/button'
import { Dialog } from '@/components/primitives/dialog'
import { PageHeader } from '@/components/primitives/page-header'
import { Text } from '@/components/primitives/text'
import { useAccounts } from '@/hooks/queries/use-accounts'
import { usePatchEntry } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePayees } from '@/hooks/queries/use-payees'
import { useEntryMovements } from '@/hooks/use-entry-movements'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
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

  const patch = usePatchEntry()
  const [ask, setAsk] = useState<{ ref: string; reconciled: boolean }>()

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
          <div className="flex items-center gap-3">
            <Text as="p" tone="figure" className="text-2xl">
              {account === undefined
                ? absent
                : formatMoney(account.base_amount_minor, money.scale.units).toDisplay(
                    money.scale.currency,
                  )}
            </Text>
            <Link
              to="/analytics"
              search={{ focus: ref }}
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
        onReconcile={(row) => {
          setAsk({ ref: row.ref, reconciled: !row.isReconciled })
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
        title={ask?.reconciled === true ? 'Tick this entry off?' : 'Take the tick back?'}
        description={
          ask?.reconciled === true
            ? 'Reconciling ties the row to the statement it was paid from. It moves no money, and the journal records the tick.'
            : 'The entry goes back to unaudited. Its postings and its balance stay exactly as they are.'
        }
        footer={
          <Button
            tone={ask?.reconciled === true ? 'primary' : 'quiet'}
            size="sm"
            loading={patch.isPending}
            onClick={() => {
              if (ask === undefined) {
                return
              }

              patch.mutate(
                { ref: ask.ref, body: { reconciled: ask.reconciled } },
                { onSuccess: () => setAsk(undefined) },
              )
            }}
          >
            {ask?.reconciled === true ? 'Reconcile' : 'Unreconcile'}
          </Button>
        }
      >
        <Text as="p" tone="caption" className="text-text-faint">
          {ask === undefined ? '' : `Entry ${ask.ref}`}
        </Text>
      </Dialog>
    </div>
  )
}
