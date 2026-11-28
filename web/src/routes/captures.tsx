import { Link } from '@tanstack/react-router'
import { ArrowRight, Plus } from 'lucide-react'
import { useState } from 'react'

import { buttonStyles } from '@/components/primitives/button'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { DebounceForm, TextField } from '@/components/ui/form'
import { useCaptures } from '@/hooks/queries/use-captures'
import { cn } from '@/lib/cn'
import { CaptureList } from '@/modules'

/** Stable crumbs: a new array on every render would re-render the trail for nothing. */
const captureCrumbs = [{ label: 'Manage', to: '/manage' }, { label: 'Captures' }] as const

/** The three questions a queue answers: what needs me, what was settled, all of it. */
const statuses = [
  { label: 'To review', value: 'open' },
  { label: 'Settled', value: 'settled' },
  { label: 'All', value: 'all' },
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

  const needle = query.trim().toLowerCase()
  const rows = (captures.data?.captures ?? [])
    .filter((capture) => {
      if (status === 'all') {
        return true
      }

      const open = openStatuses.has(capture.status)

      return status === 'open' ? open : !open
    })
    .filter(
      (capture) =>
        needle === '' ||
        capture.ref.includes(needle) ||
        (capture.raw_text ?? '').toLowerCase().includes(needle),
    )

  return (
    <div className="space-y-6">
      <PageHeader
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
        <SegmentGroup
          value={status}
          options={[...statuses]}
          onValueChange={(next) => {
            setStatus(next === 'settled' ? 'settled' : next === 'all' ? 'all' : 'open')
          }}
        />
      </div>

      <DebounceForm<{ q: string }>
        className="bg-surface-sunken border-border sticky top-14 z-20 max-w-sm border-b py-2 lg:top-[4.5rem]"
        defaultValues={{ q: '' }}
        onDebounce={(values) => {
          setQuery(values.q)
        }}
      >
        {() => <TextField<{ q: string }> name="q" label="Search" placeholder="text or ref" />}
      </DebounceForm>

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
            <PanelHead
              eyebrow="Captures"
              description="Approving a capture is the next screen; the queue itself is read-only here."
            />
            <div className="pt-4">
              <CaptureList rows={rows} />
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}
