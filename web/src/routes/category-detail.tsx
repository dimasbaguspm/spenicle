import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { Archive, ArchiveRestore, ChartLine, Pencil } from 'lucide-react'

import { PageHeader } from '@/components/primitives/page-header'
import { useAccounts, usePatchAccount } from '@/hooks/queries/use-accounts'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePayees } from '@/hooks/queries/use-payees'
import { useEntryMovements } from '@/hooks/use-entry-movements'
import { useMoney } from '@/hooks/use-money'

import { formatMoney } from '@/lib/money'
import { absent } from '@/lib/text'
import { DetailHeading } from '@/components/primitives'
import {
  AppearanceTile,
  EntryMovements,
  accountIndex,
  resolveAppearance,
  useAccountDetailCopy,
} from '@/modules'

/** One category and what it filed, with the register's filters: the month question lives here. */
export function CategoryDetailPage() {
  const { ref } = useParams({ from: '/manage/categories/$ref' })
  const search = useSearch({ from: '/manage/categories/$ref' })
  const navigate = useNavigate({ from: '/manage/categories/$ref' })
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
    mode: 'category',
  })

  const accounts = meta.data?.accounts ?? []
  const account = held.data?.accounts[0]
  const patchAccount = usePatchAccount()
  const payeeRows = payees.data?.payees ?? []
  const copy = useAccountDetailCopy('category', account?.name ?? absent)
  const appearance =
    account === undefined
      ? undefined
      : resolveAppearance(account.metadata, {
          entity: 'account',
          kind: account.kind,
          seed: account.ref,
        })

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
          <DetailHeading
            figure={
              account === undefined
                ? absent
                : formatMoney(account.base_amount_minor, money.scale.units)
                    .absolute()
                    .toDisplay(money.scale.currency)
            }
            caption={account?.archived === true ? 'archived' : (account?.kind ?? absent)}
            actions={[
              {
                key: 'analytics',
                label: 'Analytics',
                icon: ChartLine,
                to: '/manage/categories/$ref/analytics',
                params: { ref },
              },
              {
                key: 'edit',
                label: 'Edit',
                icon: Pencil,
                to: '/manage/categories/$ref/edit',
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
        mode="category"
        view={movements}
        accounts={accounts}
        payees={payeeRows}
        index={accountIndex(accounts)}
        scale={money.scale}
      />
    </div>
  )
}
