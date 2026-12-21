import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { Archive, ArchiveRestore, ChartLine, Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { useAccounts, usePatchAccount } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePayees } from '@/features/payees'
import { CategoryBudgetPanel } from '@/features/budgets'
import { useEntryMovements, EntryMovements } from '@/features/ledger'
import { useMoney } from '@/shared/hooks/use-money'

import { formatMoney } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'
import { DetailHeading } from '@/shared/ui/primitives'
import { AppearanceTile, resolveAppearance } from '@/features/appearance'
import { accountIndex, accountKindLabel } from '@/shared/lib/account'
import { useAccountDetailCopy } from '../copy'

/** One category and what it filed, with the register's filters: the month question lives here. */
export function CategoryDetailPage() {
  const { ref } = useParams({ from: '/manage/categories/$ref' })
  const search = useSearch({ from: '/manage/categories/$ref' })
  const navigate = useNavigate({ from: '/manage/categories/$ref' })
  const { t } = useTranslation()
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
            eyebrow={
              account === undefined
                ? absent
                : account.archived === true
                  ? `${accountKindLabel(account.kind, t)} · ${t('status.archived')}`
                  : accountKindLabel(account.kind, t)
            }
            figure={
              account === undefined
                ? absent
                : formatMoney(account.base_amount_minor, money.scale.units)
                    .absolute()
                    .toDisplay(money.scale.currency)
            }
            caption={
              account?.archived === true ? t('status.archived') : accountKindLabel(account?.kind, t)
            }
            actions={[
              {
                key: 'analytics',
                label: t('nav.analytics'),
                icon: ChartLine,
                to: '/manage/categories/$ref/analytics',
                params: { ref },
              },
              {
                key: 'edit',
                label: t('common.edit'),
                icon: Pencil,
                to: '/manage/categories/$ref/edit',
                params: { ref },
              },
              {
                key: 'archive',
                label: t(account?.archived === true ? 'common.restore' : 'common.archive'),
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

      {account === undefined ? null : (
        <CategoryBudgetPanel
          accountRef={account.ref}
          accountName={account.name}
          accountKind={account.kind}
          accountArchived={account.archived === true}
        />
      )}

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
