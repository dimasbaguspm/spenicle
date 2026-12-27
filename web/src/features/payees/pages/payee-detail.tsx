import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { Archive, ArchiveRestore, ChartLine, Merge, Pencil } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Anchor } from '@/shared/ui/primitives/anchor'
import { Panel } from '@/shared/ui/primitives/panel'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePayees, usePatchPayee } from '../queries'
import { useEntryMovements, EntryMovements } from '@/features/ledger'
import { useMoney } from '@/shared/hooks/use-money'

import { DateFormat, formatDate } from '@/shared/lib/date'
import { deeplink } from '@/shared/lib/deeplink'
import { absent } from '@/shared/lib/text'
import { DetailHeading } from '@/shared/ui/primitives'
import { AppearanceTile, resolveAppearance } from '@/features/appearance'
import { accountIndex } from '@/shared/lib/account'
import { usePayeeDetailCopy } from '../copy'
import { payeeRows } from '../model/row'
import { MergePayeeDialog } from '../components/merge-payee-dialog'

/** One payee: the defaults it carries, and everything paid to it, narrowed like the register. */
export function PayeeDetailPage() {
  const { ref } = useParams({ from: '/manage/payees/$ref' })
  const search = useSearch({ from: '/manage/payees/$ref' })
  const navigate = useNavigate({ from: '/manage/payees/$ref' })
  const { t } = useTranslation()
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
  const allPayees = meta.data?.payees ?? []
  const row = payeeRows(payee === undefined ? [] : [payee], accounts)[0]
  const copy = usePayeeDetailCopy(row?.name ?? absent)
  const patchPayee = usePatchPayee()
  const [mergeOpen, setMergeOpen] = useState(false)
  const appearance =
    payee === undefined
      ? undefined
      : resolveAppearance(payee.metadata, { entity: 'payee', seed: payee.ref })
  const defaultAccount = row?.account ?? absent
  const defaultCategory = row?.category ?? absent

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
            caption={row?.archived === true ? t('status.archived') : undefined}
            actions={[
              {
                key: 'analytics',
                label: t('nav.analytics'),
                icon: ChartLine,
                to: '/manage/payees/$ref/analytics',
                params: { ref },
              },
              {
                key: 'edit',
                label: t('common.edit'),
                icon: Pencil,
                to: '/manage/payees/$ref/edit',
                params: { ref },
              },
              {
                key: 'merge',
                label: t('payee.merge.action'),
                icon: Merge,
                onSelect: () => {
                  setMergeOpen(true)
                },
              },
              {
                key: 'archive',
                label: t(row?.archived === true ? 'common.restore' : 'common.archive'),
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
          <Fact label={t('payee.detail.defaultAccount')}>
            {payee?.default_account_ref === undefined || defaultAccount === absent ? (
              defaultAccount
            ) : (
              <Anchor {...deeplink.account(payee.default_account_ref)}>{defaultAccount}</Anchor>
            )}
          </Fact>
          <Fact label={t('payee.detail.defaultCategory')}>
            {payee?.default_category_ref === undefined || defaultCategory === absent ? (
              defaultCategory
            ) : (
              <Anchor {...deeplink.category(payee.default_category_ref)}>{defaultCategory}</Anchor>
            )}
          </Fact>
          <Fact
            label={t('payee.detail.place')}
            value={
              payee?.lat_e6 === undefined || payee?.lng_e6 === undefined
                ? t('payee.detail.notSaved')
                : `${(payee.lat_e6 / 1e6).toFixed(5)}, ${(payee.lng_e6 / 1e6).toFixed(5)}`
            }
            mono
          />
          <Fact
            label={t(row?.archived === true ? 'payee.detail.archivedAdded' : 'payee.detail.added')}
            value={formatDate(payee?.created_at, DateFormat.Day)}
          />
        </Facts>
      </Panel>

      {payee === undefined ? null : (
        <MergePayeeDialog
          open={mergeOpen}
          onOpenChange={setMergeOpen}
          payee={payee}
          payees={allPayees}
          onDone={(toRef) => {
            setMergeOpen(false)
            void navigate({ to: '/manage/payees/$ref', params: { ref: toRef } })
          }}
        />
      )}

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
