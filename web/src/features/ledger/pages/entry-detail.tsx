import { Link, useParams } from '@tanstack/react-router'
import { Pencil, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Breadcrumb } from '@/shared/ui/primitives/breadcrumb'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { Field } from '@/shared/ui/primitives/field'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { SkeletonFacts } from '@/shared/ui/primitives/skeleton'
import { useEntityAudit, useLedgerAudit, EntryTimeline, timelineRows } from '@/features/audit'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useEntry, usePatchEntry } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoney } from '@/shared/hooks/use-money'
import { cn } from '@/shared/lib/cn'
import { accountIndex } from '@/shared/lib/account'
import { EntryDetail } from '../components/entry-detail'
import { entryRow } from '../model/row'

/**
 * One entry, whole: its postings, the accounts behind them and the metadata a row cannot hold.
 *
 * Nothing in this ledger is deleted. Taking an entry back is a reversal: a mirror entry cancels
 * it, both stay in the journal, and the pair is what the audit trail reads later.
 */
export function EntryDetailPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const { ref } = useParams({ from: '/ledger/$ref' })
  const entry = useEntry(ref)
  const meta = useMeta()
  const money = useMoney()
  const audit = useEntityAudit('ledger_entry', ref)
  const scan = useLedgerAudit()

  const accounts = accountIndex(meta.data?.accounts ?? [])
  const entryCrumbs = [
    { label: t('common.home'), to: '/dashboard' },
    { label: t('nav.register'), to: '/ledger' },
    {
      label:
        entry.data === undefined
          ? t('entry.register.entry')
          : entryRow(entry.data, accounts, money.scale).title,
    },
  ]
  // A reversal cancels an entry; reversing it again would resurrect the pair, so the action is
  // offered only on an entry that stands on its own and has not been taken back.
  const reversible =
    entry.data?.reversed_at === undefined && (entry.data?.reversal_of_ref ?? '') === ''

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Breadcrumb items={entryCrumbs} />
        <div className="flex items-center gap-2">
          <Link
            to="/ledger/$ref/edit"
            params={{ ref }}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Pencil className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
            {t('entry.action.edit')}
          </Link>
          {reversible ? <ReverseAction entryRef={ref} /> : null}
        </div>
      </header>

      {entry.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(entry.error)}
        </Text>
      )}

      {entry.data === undefined ? (
        entry.isPending ? (
          <Panel pad="md">
            <SkeletonFacts rows={3} />
          </Panel>
        ) : null
      ) : (
        <>
          <EntryDetail
            entry={entry.data}
            accounts={accounts}
            payees={meta.data?.payees ?? []}
            scale={money.scale}
          />

          <Panel>
            <div className="border-border border-b px-5 py-4 sm:px-6">
              <Text as="p" tone="section">
                {t('entry.action.timeline')}
              </Text>
            </div>
            <EntryTimeline
              rows={timelineRows(
                [...(audit.data?.audit ?? []), ...(scan.data?.audit ?? [])],
                ref,
                t,
              )}
            />
          </Panel>
        </>
      )}
    </div>
  )
}

/**
 * The delete this product has: a dialog that says what will happen, an optional reason that lands
 * in the journal, and a mirror entry that does the cancelling.
 */
function ReverseAction({ entryRef }: { entryRef: string }) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const patch = usePatchEntry()

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title={t('entry.action.reverseTitle')}
      description={t('entry.action.reverseDescription')}
      trigger={
        <Button tone="quiet" size="sm" className="text-danger hover:text-danger">
          <Undo2 className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
          {t('entry.action.reverse')}
        </Button>
      }
      footer={
        <Button
          tone="danger"
          size="sm"
          loading={patch.isPending}
          onClick={() => {
            patch.mutate(
              { ref: entryRef, body: { reverse: true, ...(reason === '' ? {} : { reason }) } },
              {
                onSuccess: () => {
                  setOpen(false)
                  setReason('')
                },
              },
            )
          }}
        >
          {t('entry.action.reverseSubmit')}
        </Button>
      }
    >
      <div className="space-y-3">
        <Field label={t('entry.action.reverseReason')}>
          <TextInput
            value={reason}
            placeholder={t('entry.action.reverseReasonPlaceholder')}
            autoComplete="off"
            onChange={(event) => {
              setReason(event.target.value)
            }}
          />
        </Field>
        {patch.error === null ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {apiError(patch.error)}
          </Text>
        )}
        <Text as="p" tone="caption" className="text-text-faint">
          {t('entry.action.reverseNote')}
        </Text>
      </div>
    </Dialog>
  )
}
