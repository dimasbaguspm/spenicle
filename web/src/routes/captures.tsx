import { Link } from '@tanstack/react-router'
import { ArrowRight, Plus } from 'lucide-react'
import { useState } from 'react'

import { buttonStyles } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelHead } from '@/components/primitives/panel'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'
import { DebounceForm, TextField } from '@/components/ui/form'
import { useCaptures } from '@/hooks/queries/use-captures'
import { useMeta } from '@/hooks/queries/use-meta'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { CaptureList, captureRow, tours } from '@/modules'

/** Stable crumbs: a new array on every render would re-render the trail for nothing. */
const captureCrumbs = [{ label: 'Manage', to: '/manage' }, { label: 'Captures' }] as const

/** The two questions a queue answers, then the exact states behind them. */
const statuses = [
  { label: 'To review', value: 'open' },
  { label: 'Settled', value: 'settled' },
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Extracting', value: 'extracting' },
  { label: 'Duplicate', value: 'duplicate' },
  { label: 'Failed', value: 'failed' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
] as const

type Status = (typeof statuses)[number]['value']

const openStatuses = new Set(['pending', 'duplicate', 'extracting'])

/**
 * The inbox: what arrived, in the order it arrived, narrowed by a search that reads the text the
 * intake sent and the ref it stamped. Nothing is hidden once it is settled — an approved or a
 * rejected capture is part of the record, so the filter starts on "To review" and never deletes.
 */
export function CapturesPage() {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<Status>('open')
  const captures = useCaptures({ limit: 100 })
  const meta = useMeta()
  const money = useMoney()

  const unitsOf = (code: string): number =>
    meta.data?.currencies.find((row) => row.code === code)?.minor_units ?? money.scale.units
  const needle = query.trim().toLowerCase()
  const rows = (captures.data?.captures ?? [])
    .filter((capture) => {
      if (status === 'all') {
        return true
      }

      const open = openStatuses.has(capture.status)

      return status === 'open' ? open : status === 'settled' ? !open : capture.status === status
    })
    .filter(
      (capture) =>
        needle === '' ||
        capture.ref.includes(needle) ||
        (capture.raw_text ?? '').toLowerCase().includes(needle) ||
        (capture.draft_json ?? '').toLowerCase().includes(needle),
    )
    .map((capture) => captureRow(capture, unitsOf))

  return (
    <div className="space-y-6">
      <PageHeader
        tour={tours.captures}
        items={captureCrumbs}
        title="Everything the intake caught"
        subtitle="A capture is a file until you say what it was; the settled ones stay."
        action={
          <Link
            to="/manage/captures/new"
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            New capture
          </Link>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <Field label="Status">
          <SelectInput
            value={status}
            options={[...statuses]}
            onChange={(next) => {
              setStatus(statuses.find((row) => row.value === next)?.value ?? 'open')
            }}
          />
        </Field>

        <DebounceForm<{ q: string }>
          className="max-w-sm flex-1"
          defaultValues={{ q: '' }}
          onDebounce={(values) => {
            setQuery(values.q)
          }}
        >
          {() => (
            <TextField<{ q: string }> name="q" label="Search" placeholder="text, ref or merchant" />
          )}
        </DebounceForm>
      </div>

      {captures.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {captures.error.message}
        </Text>
      )}

      <Panel className="p-5 sm:p-6">
        {rows.length === 0 ? (
          <div className="max-w-prose space-y-2.5">
            <Text as="p" tone="section">
              Captures
            </Text>
            <Text as="h2" tone="title" className="text-2xl">
              {needle === '' ? 'Empty queue' : 'Nothing matches'}
            </Text>
            <Text as="p" tone="muted" className="leading-relaxed">
              {needle === ''
                ? 'A receipt photo, a share sheet, a forwarded mail. It lands here until you decide what it was. Nothing posts itself.'
                : 'No capture carries that text or that ref. Clear the search to see the whole queue.'}
            </Text>
            <div className="pt-3">
              <Link
                to={needle === '' ? '/manage/captures/new' : '/ledger'}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                {needle === '' ? 'Capture one' : 'Open register'}
                <ArrowRight className="size-3.5" aria-hidden="true" strokeWidth={2} />
              </Link>
            </div>
          </div>
        ) : (
          <>
            <PanelHead eyebrow="Captures" />
            <div className="pt-4">
              <CaptureList rows={rows} />
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}
