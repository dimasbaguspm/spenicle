import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { Archive, ArchiveRestore, ChartLine, Pencil } from 'lucide-react'

import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Facts, Fact } from '@/components/primitives/facts'
import { useMeta } from '@/hooks/queries/use-meta'
import { usePayees, usePatchPayee } from '@/hooks/queries/use-payees'
import { useEntryMovements } from '@/hooks/use-entry-movements'
import { useMoney } from '@/hooks/use-money'

import { DateFormat, formatDate } from '@/lib/date'
import { absent } from '@/lib/text'
import { DetailHeading } from '@/components/primitives'
import {
  AppearanceTile,
  EntryMovements,
  accountIndex,
  resolveAppearance,
  usePayeeDetailCopy,
  payeeRows,
} from '@/modules'

/** One payee: the defaults it carries, and everything paid to it, narrowed like the register. */
export function PayeeDetailPage() {
  const { ref } = useParams({ from: '/manage/payees/$ref' })
  const search = useSearch({ from: '/manage/payees/$ref' })
  const navigate = useNavigate({ from: '/manage/payees/$ref' })
  const money = useMoney()
  const meta = useMeta()
  const held = usePayees({ refs: ref, limit: 1 })

  const movements = useEntryMovements({
    search,
    onChange: (next) => {
      void navigate({ search: next, replace: true })
    },
    pinned: { payee: ref },
    mode: 'payee',
  })

  const payee = held.data?.payees[0]
  const accounts = meta.data?.accounts ?? []
  const row = payeeRows(payee === undefined ? [] : [payee], accounts)[0]
  const copy = usePayeeDetailCopy(row?.name ?? absent)
  const patchPayee = usePatchPayee()
  const appearance =
    payee === undefined
      ? undefined
      : resolveAppearance(payee.metadata, { entity: 'payee', seed: payee.ref })

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        leading={
          appearance === undefined || payee === undefined ? undefined : (
            <AppearanceTile value={appearance} name={payee.name} size="lg" />
          )
        }
        action={
          <DetailHeading
            caption={row?.archived === true ? 'archived' : undefined}
            actions={[
              {
                key: 'analytics',
                label: 'Analytics',
                icon: ChartLine,
                to: '/manage/payees/$ref/analytics',
                params: { ref },
              },
              {
                key: 'edit',
                label: 'Edit',
                icon: Pencil,
                to: '/manage/payees/$ref/edit',
                params: { ref },
              },
              {
                key: 'archive',
                label: row?.archived === true ? 'Restore' : 'Archive',
                icon: row?.archived === true ? ArchiveRestore : Archive,
                pending: patchPayee.isPending,
                onSelect: () => {
                  patchPayee.mutate({ ref, body: { archived: row?.archived !== true } })
                },
              },
            ]}
          />
        }
      />

      <Panel pad="md">
        <Facts className="grid gap-4 sm:grid-cols-3 sm:gap-6">
          <Fact label="Default account" value={row?.account ?? absent} />
          <Fact label="Default category" value={row?.category ?? absent} />
          <Fact
            label="Place"
            value={
              payee?.lat_e6 === undefined || payee?.lng_e6 === undefined
                ? 'not saved yet'
                : `${(payee.lat_e6 / 1e6).toFixed(5)}, ${(payee.lng_e6 / 1e6).toFixed(5)}`
            }
            mono
          />
          <Fact
            label={row?.archived === true ? 'Archived, added' : 'Added'}
            value={formatDate(payee?.created_at, DateFormat.Day)}
          />
        </Facts>
      </Panel>

      <EntryMovements
        mode="payee"
        view={movements}
        accounts={accounts}
        payees={payee === undefined ? [] : [payee]}
        index={accountIndex(accounts)}
        scale={money.scale}
      />
    </div>
  )
}
