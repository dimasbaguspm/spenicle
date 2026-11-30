import { CaptureSource } from '@/components/ui/capture-source'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { Repeat } from 'lucide-react'
import { useState } from 'react'

import type { Capture } from '@/api/types'
import { List, ListItem } from '@/components/primitives/list'
import { Button, buttonStyles } from '@/components/primitives/button'
import { Clipboard } from '@/components/primitives/clipboard'
import { Dialog } from '@/components/primitives/dialog'
import { Field } from '@/components/primitives/field'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelHead } from '@/components/primitives/panel'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { useEntityAudit } from '@/hooks/queries/use-audit'
import { useCaptures, useReviewCapture } from '@/hooks/queries/use-captures'
import { useEntry } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { DateFormat, formatDate } from '@/lib/date'
import { type Draft, draftFacts, parseDraft } from '@/modules/capture/draft'
import { captureTimeline, EntryTimeline, recurringPrefill } from '@/modules'

const tabs = [
  { label: 'Source', value: 'source' },
  { label: 'Read by the rail', value: 'rail' },
] as const

/**
 * One capture, as a page: what arrived and what the rail read about it, then the two things a person
 * can do with it. Confirming happens on the draft page, where the form is, so this screen stays a
 * reading surface and the queue has one decision instead of a form pre-filled on a guess.
 */
export function CaptureReviewPage() {
  const { ref } = useParams({ from: '/manage/captures/$ref' })
  const held = useCaptures({ refs: ref, limit: 1 })
  const meta = useMeta()
  const money = useMoney()

  const [tab, setTab] = useState<'source' | 'rail'>('source')

  const capture = held.data?.captures[0]
  const draft = parseDraft(capture?.draft_json)
  const unitsOf = (code: string): number =>
    meta.data?.currencies.find((row) => row.code === code)?.minor_units ?? money.scale.units
  const facts = draftFacts(draft, unitsOf, money.scale.currency)

  // an approved capture points at the entry it wrote: that entry is what a schedule starts from
  const settled = useEntry(capture?.resolved_entry_ref ?? '')
  const prefill = recurringPrefill(settled.data, meta.data?.accounts ?? [], money.scale)

  const links: { to: '/ledger/$ref' | '/manage/recurring/$ref'; ref: string; label: string }[] = []

  if ((capture?.resolved_entry_ref ?? '') !== '') {
    links.push({
      to: '/ledger/$ref',
      ref: capture?.resolved_entry_ref ?? '',
      label: 'The entry it wrote',
    })
  }

  const ruleRef = ruleRefOf(capture?.draft_json)

  if (ruleRef !== '') {
    links.push({ to: '/manage/recurring/$ref', ref: ruleRef, label: 'The rule that queued it' })
  }

  const pending = capture?.status === 'pending' || capture?.status === 'duplicate'
  const opening =
    (capture?.raw_text ?? '')
      .split('\n')
      .find((line) => line.trim() !== '')
      ?.trim() ?? ''
  const title =
    draft?.merchant !== undefined && draft.merchant !== ''
      ? draft.merchant
      : opening === ''
        ? `A ${capture?.kind ?? 'capture'}`
        : opening

  return (
    <div className="space-y-6">
      <PageHeader
        items={[
          { label: 'Manage', to: '/manage' },
          { label: 'Captures', to: '/manage/captures' },
        ]}
        title={title}
        subtitle={
          capture === undefined
            ? 'Reading the capture.'
            : capture.extraction_error !== undefined && capture.extraction_error !== ''
              ? `The rail did not answer: ${capture.extraction_error}`
              : pending
                ? 'Two ways out: draft the entry the rail read, or reject the capture.'
                : `This capture is ${capture.status}.`
        }
        action={
          pending ? (
            <div className="flex flex-wrap items-center gap-2">
              <RejectDialog captureRef={ref} />
              <Link
                to="/manage/captures/$ref/draft"
                params={{ ref }}
                className={cn(buttonStyles({ tone: 'primary', size: 'sm' }))}
              >
                Draft
              </Link>
              {prefill === undefined ? null : (
                <Link
                  to="/manage/recurring/new"
                  search={prefill}
                  className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}
                >
                  <Repeat className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
                  Make it recurring
                </Link>
              )}
            </div>
          ) : undefined
        }
      />

      {held.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {held.error.message}
        </Text>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="space-y-4">
          <SegmentGroup
            value={tab}
            options={[...tabs]}
            onValueChange={(next) => {
              setTab(next === 'rail' ? 'rail' : 'source')
            }}
          />

          {tab === 'source' ? (
            capture === undefined ? null : (
              <CaptureSource
                captureRef={ref}
                kind={capture.kind}
                receivedAt={capture.received_at}
                rail={capture.extraction_rail}
                model={capture.extraction_model}
                text={capture.raw_text}
              />
            )
          ) : draft === undefined ? (
            <Panel className="p-5 sm:p-6">
              <div className="space-y-2">
                <PanelHead eyebrow="Read by the rail" />
                <Text as="p" tone="muted">
                  Nothing was read: the capture has no extraction answer, so the fields are typed by
                  hand. Draft still opens the form, empty.
                </Text>
              </div>
            </Panel>
          ) : (
            <ReadPanel draft={draft} facts={facts} raw={capture?.draft_json} />
          )}

          {capture?.status === undefined ? null : pending ? null : (
            <Panel className="p-5 sm:p-6">
              <div className="space-y-2">
                <Text as="p" tone="section">
                  Settled
                </Text>
                <Text as="p" tone="muted">
                  This capture is {capture.status}.{' '}
                  {capture.resolved_entry_ref === undefined
                    ? 'It posted nothing; approving is the only thing that writes an entry.'
                    : 'It posted an entry, and that entry is in the register.'}
                </Text>
              </div>
            </Panel>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24">
          <CaptureDetails capture={capture} />

          <Panel>
            <div className="border-border border-b px-5 py-4">
              <Text as="p" tone="section">
                What happened
              </Text>
            </div>
            <CaptureTimeline capture={capture} />
          </Panel>

          {links.length === 0 ? null : (
            <Panel className="p-5 sm:p-6">
              <PanelHead eyebrow="Related" />
              <nav className="flex flex-col items-start gap-2 pt-3">
                {links.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    params={{ ref: link.ref }}
                    className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  )
}

/** Rejecting is a decision, so it asks first: the reason is optional, the confirmation is not. */
function RejectDialog({ captureRef }: { captureRef: string }) {
  const navigate = useNavigate()
  const review = useReviewCapture()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title="Reject this capture?"
      description="Rejecting keeps the file and the words, and writes nothing to the ledger. It cannot be undone; a new capture starts over."
      trigger={
        <Button tone="quiet" size="sm" type="button">
          Reject
        </Button>
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button tone="quiet" onClick={() => setOpen(false)}>
            Keep it
          </Button>
          <Button
            tone="danger"
            loading={review.isPending}
            onClick={() => {
              review.mutate(
                {
                  ref: captureRef,
                  body: {
                    action: 'reject',
                    ...(reason.trim() === '' ? {} : { reason: reason.trim() }),
                  },
                },
                {
                  onSuccess: () => {
                    setOpen(false)
                    void navigate({ to: '/manage/captures' })
                  },
                },
              )
            }}
          >
            Reject capture
          </Button>
        </div>
      }
    >
      <Field label="Reason">
        <TextInput
          value={reason}
          placeholder="not a receipt, already logged"
          autoComplete="off"
          onChange={(event) => {
            setReason(event.target.value)
          }}
        />
      </Field>

      {review.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {review.error.message}
        </Text>
      )}
    </Dialog>
  )
}

/** One label and one value, with a copy on the rows whose value can be too long to read whole. */
function Fact({
  label,
  value,
  copy = false,
  mono = false,
}: {
  label: string
  value: string
  copy?: boolean | undefined
  mono?: boolean | undefined
}) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-text-muted shrink-0 text-[0.625rem] tracking-[0.12em] uppercase">
        {label}
      </dt>
      <dd className="flex min-w-0 items-center gap-1">
        <span className={cn('truncate text-right text-sm', mono && 'font-mono text-xs')}>
          {value}
        </span>
        {copy ? <Clipboard compact value={value} /> : null}
      </dd>
    </div>
  )
}

/** The row's own facts, in the rail: what it is, who read it, and how to find it again. */
function CaptureDetails({ capture }: { capture: Capture | undefined }) {
  const rows = [
    { label: 'Status', value: capture?.status ?? '' },
    { label: 'Kind', value: capture?.kind ?? '' },
    { label: 'Ref', value: capture?.ref ?? '', copy: true, mono: true },
    {
      label: 'Arrived',
      value:
        capture?.received_at === undefined
          ? ''
          : formatDate(capture.received_at, DateFormat.Timestamp),
    },
    { label: 'Rail', value: capture?.extraction_rail ?? '' },
    { label: 'Model', value: capture?.extraction_model ?? '', copy: true },
    { label: 'Job', value: capture?.job_ref ?? '', copy: true, mono: true },
    {
      label: 'Resolved',
      value:
        capture?.resolved_at === undefined
          ? ''
          : formatDate(capture.resolved_at, DateFormat.Timestamp),
    },
  ].filter((row) => row.value !== '')

  return (
    <Panel className="space-y-3 p-5 sm:p-6">
      <PanelHead eyebrow="Capture" />

      <dl className="space-y-2">
        {rows.map((row) => (
          <Fact
            key={row.label}
            label={row.label}
            value={row.value}
            copy={row.copy ?? false}
            mono={row.mono ?? false}
          />
        ))}
      </dl>
    </Panel>
  )
}

/** What the rail answered, printed so every figure is checked against the document. */
function ReadPanel({
  draft,
  facts,
  raw,
}: {
  draft: Draft
  facts: { label: string; value: string }[]
  raw: string | undefined
}) {
  return (
    <Panel className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PanelHead eyebrow="Read by the rail" />
        <span
          className={`text-[0.625rem] tracking-[0.12em] uppercase ${
            draft.valid ? 'text-success' : 'text-warning'
          }`}
        >
          {draft.valid ? 'complete' : 'with doubts'}
        </span>
      </div>

      {facts.length === 0 ? (
        <Text as="p" tone="muted">
          The rail answered, but nothing in it is a field the form can use.
        </Text>
      ) : (
        <dl className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
          {facts.map((fact) => (
            <Fact key={fact.label} label={fact.label} value={fact.value} copy />
          ))}
        </dl>
      )}

      {draft.violations.length === 0 ? null : (
        <List className="space-y-1">
          {draft.violations.map((line) => (
            <ListItem key={line}>
              <Text as="p" tone="caption" className="text-danger">
                Unsure about {line}
              </Text>
            </ListItem>
          ))}
        </List>
      )}

      {raw === undefined || raw === '' ? null : (
        <details className="group" open={!draft.valid}>
          <summary className="text-text-muted hover:text-text flex cursor-pointer items-center gap-2 text-[0.625rem] tracking-[0.12em] uppercase">
            Raw answer
            <Clipboard compact value={pretty(raw)} />
          </summary>
          <pre className="border-border bg-surface mt-2 max-h-72 overflow-auto rounded-md border p-3 text-xs whitespace-pre-wrap">
            {pretty(raw)}
          </pre>
        </details>
      )}
    </Panel>
  )
}

/** The journal's side of the story: when it arrived, when the rail was asked, who decided. */
function CaptureTimeline({ capture }: { capture: Capture | undefined }) {
  const audit = useEntityAudit('capture', capture?.ref ?? '')

  return <EntryTimeline rows={captureTimeline(audit.data?.audit ?? [], capture)} />
}

function ruleRefOf(draft: string | undefined): string {
  if (draft === undefined || draft === '') {
    return ''
  }

  try {
    const parsed = JSON.parse(draft) as { recurring_rule_ref?: unknown }
    const ref = parsed.recurring_rule_ref

    return typeof ref === 'string' ? ref : ''
  } catch {
    return ''
  }
}

const pretty = (raw: string): string => {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}
