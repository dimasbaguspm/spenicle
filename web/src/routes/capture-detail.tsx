import { CaptureSource } from '@/components/ui/capture-source'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { Repeat } from 'lucide-react'
import { useState } from 'react'

import type { Account, Payee } from '@/api/types'
import { Button, buttonStyles } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelHead } from '@/components/primitives/panel'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { DateField, Form, TextField } from '@/components/ui/form'
import { useCaptures, useReviewCapture } from '@/hooks/queries/use-captures'
import { useEntry } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { useMoney } from '@/hooks/use-money'
import { DateFormat, formatDate } from '@/lib/date'
import { cn } from '@/lib/cn'

import { parseMoney } from '@/lib/money'
import { absent } from '@/lib/text'
import { type DraftPrefill, draftFacts, draftPrefill, parseDraft } from '@/modules/capture/draft'
import {
  directions,
  emptyEntryForm,
  entryResolver,
  isCategoryKind,
  isMoneyKind,
  recurringPrefill,
  type EntryFormValues,
} from '@/modules'
import { Controller } from 'react-hook-form'

type Direction = 'expense' | 'income'

/**
 * The review screen: a capture is unconfirmed by definition, and approval is the only thing that
 * writes an entry. It is the new-entry form with one difference: what the extraction rail read
 * arrives as the starting values, printed above the form so each figure can be checked against the
 * document. Rejecting sits beside approving instead of in a second panel below it.
 */
export function CaptureReviewPage() {
  const { ref } = useParams({ from: '/manage/captures/$ref' })
  const navigate = useNavigate()
  const held = useCaptures({ refs: ref, limit: 1 })
  const meta = useMeta()
  const money = useMoney()

  const capture = held.data?.captures[0]
  const accounts = meta.data?.accounts ?? []
  const payees = meta.data?.payees ?? []
  const pending = capture?.status === 'pending' || capture?.status === 'duplicate'

  // what the rail read, and the fields it can fill: the form is verified, not typed
  const draft = parseDraft(capture?.draft_json)
  const read = draftPrefill(draft, {
    accounts,
    payees,
    currency: money.scale.currency,
    units: money.scale.units,
  })
  const unitsOf = (code: string): number =>
    meta.data?.currencies.find((row) => row.code === code)?.minor_units ?? money.scale.units
  const facts = draftFacts(draft, unitsOf, money.scale.currency)

  // an approved capture points at the entry it wrote: that entry is what a schedule starts from
  const settled = useEntry(capture?.resolved_entry_ref ?? '')
  const prefill = recurringPrefill(settled.data, accounts, money.scale)

  // what this capture came from and what it became, as links a reviewer can follow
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

  return (
    <div className="space-y-6">
      <PageHeader
        items={[
          { label: 'Manage', to: '/manage' },
          { label: 'Captures', to: '/manage/captures' },
        ]}
        title="What was this?"
        subtitle={
          capture?.extraction_error === undefined || capture.extraction_error === ''
            ? 'Approving writes the entry; rejecting keeps the file and the reason.'
            : `The extraction rail did not answer: ${capture.extraction_error}`
        }
        action={
          prefill === undefined ? undefined : (
            <Link
              to="/manage/recurring/new"
              search={prefill}
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <Repeat className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
              Make it recurring
            </Link>
          )
        }
      />

      {held.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {held.error.message}
        </Text>
      )}

      {capture?.kind === undefined ? null : (
        <CaptureSource
          captureRef={ref}
          kind={capture.kind}
          receivedAt={capture.received_at}
          rail={capture.extraction_rail}
          model={capture.extraction_model}
        />
      )}

      <CaptureFacts
        kind={capture?.kind ?? absent}
        status={capture?.status ?? absent}
        receivedAt={capture?.received_at}
        rail={capture?.extraction_rail}
        model={capture?.extraction_model}
        text={capture?.raw_text}
        resolvedAt={capture?.resolved_at}
        resolutionNote={capture?.resolution_note}
      />

      {links.length === 0 ? null : (
        <nav className="flex flex-wrap items-center gap-2">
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
      )}

      {draft === undefined ? null : (
        <Panel className="space-y-3 p-5 sm:p-6">
          <PanelHead eyebrow="Read from the document" />

          <dl className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
            {facts.map((fact) => (
              <div key={fact.label} className="flex items-baseline justify-between gap-3">
                <dt className="text-text-muted text-[0.625rem] tracking-[0.12em] uppercase">
                  {fact.label}
                </dt>
                <dd className="text-sm">{fact.value}</dd>
              </div>
            ))}
          </dl>

          {draft.violations.length === 0 ? null : (
            <ul className="space-y-1">
              {draft.violations.map((line) => (
                <li key={line}>
                  <Text as="p" tone="caption" className="text-danger">
                    {line}
                  </Text>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {capture?.status === undefined ? null : pending ? (
        <ReviewPanel
          captureRef={ref}
          accounts={accounts}
          payees={payees}
          note={capture.raw_text ?? ''}
          suggested={capture.suggested_category_ref}
          read={read}
          onDone={() => void navigate({ to: '/manage/captures' })}
        />
      ) : (
        <Panel>
          <div className="space-y-2 p-5 sm:p-6">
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
  )
}

/** What the intake knows before anything is decided: the file, its kind, when it arrived. */
function CaptureFacts({
  kind,
  status,
  receivedAt,
  rail,
  model,
  text,
  resolvedAt,
  resolutionNote,
}: {
  kind: string
  status: string
  receivedAt: string | undefined
  rail: string | undefined
  model: string | undefined
  text: string | undefined
  resolvedAt: string | undefined
  resolutionNote: string | undefined
}) {
  return (
    <Panel className="space-y-3 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <span className="flex items-center gap-2">
          <span className="text-text-muted border-border rounded-full border px-2 py-0.5 text-[0.625rem] tracking-[0.12em] uppercase">
            {kind}
          </span>
          <span className="text-text-muted border-border rounded-full border px-2 py-0.5 text-[0.625rem] tracking-[0.12em] uppercase">
            {status}
          </span>
        </span>
        <Text as="p" tone="caption" className="text-text-faint">
          Arrived {formatDate(receivedAt, DateFormat.Timestamp)}
          {rail === undefined ? '' : `, read by ${rail}`}
          {model === undefined ? '' : ` (${model})`}
        </Text>
      </div>

      <Text as="p" tone="body">
        {text === undefined || text === '' ? 'No text came with this one.' : text}
      </Text>

      {resolvedAt === undefined ? null : (
        <Text as="p" tone="caption" className="text-text-faint">
          Resolved {formatDate(resolvedAt, DateFormat.Timestamp)}
          {resolutionNote === undefined ? '' : `: ${resolutionNote}`}
        </Text>
      )}
    </Panel>
  )
}

/**
 * The form that approves: the entry form's own order and words, so a capture is read the way an
 * entry is typed. Rejecting is a second verb on the same footer — it asks for a reason only when
 * someone reaches for it, and posts nothing either way.
 */
function ReviewPanel({
  captureRef,
  accounts,
  payees,
  note,
  suggested,
  read,
  onDone,
}: {
  captureRef: string
  accounts: readonly Account[]
  payees: readonly Payee[]
  note: string
  suggested: string | undefined
  read: DraftPrefill
  onDone: () => void
}) {
  const money = useMoney()
  const review = useReviewCapture()
  const [reason, setReason] = useState('')
  const [rejecting, setRejecting] = useState(false)

  const categoryOptions = accounts
    .filter((account) => isCategoryKind(account.kind) && !account.archived)
    .map((account) => ({ label: account.name, value: account.ref }))

  const accountOptions = accounts
    .filter((account) => isMoneyKind(account.kind) && !account.archived)
    .map((account) => ({ label: `${account.name} (${account.kind})`, value: account.ref }))

  const defaults = {
    ...emptyEntryForm(undefined, {
      accountRef: accountOptions[0]?.value,
      categoryRef: suggested ?? categoryOptions[0]?.value,
    }),
    ...read,
  }

  const reject = () => {
    review.mutate(
      {
        ref: captureRef,
        body: { action: 'reject', ...(reason.trim() === '' ? {} : { reason: reason.trim() }) },
      },
      { onSuccess: onDone },
    )
  }

  return (
    <Panel>
      <div className="space-y-4 p-5 sm:p-6">
        <PanelHead eyebrow="Approve" />

        <Form<EntryFormValues>
          defaultValues={{ ...defaults, note }}
          resolver={entryResolver}
          footer={
            <div className="border-border flex flex-wrap items-center justify-end gap-2 border-t pt-4">
              <Button tone="quiet" onClick={onDone}>
                Cancel
              </Button>
              <Button
                tone="danger"
                loading={review.isPending && !rejecting}
                onClick={() => setRejecting(true)}
              >
                Reject
              </Button>
              <Button type="submit" loading={review.isPending && !rejecting}>
                Approve
              </Button>
            </div>
          }
          onSubmit={(values) => {
            const amount = parseMoney(values.amount, money.scale.units)

            if (amount.sign() === 0) {
              return
            }

            const income = accounts.find((row) => row.ref === values.categoryRef)?.kind === 'income'
            const signed = income ? amount : amount.negate()

            review.mutate(
              {
                ref: captureRef,
                body: {
                  action: 'approve',
                  occurred_on: values.occurredOn,
                  currency: money.scale.currency,
                  note: values.note,
                  ...(values.payeeRef === '' ? {} : { payee_ref: values.payeeRef }),
                  postings: [
                    { account_ref: values.accountRef, amount_minor: signed.toMinor() },
                    { account_ref: values.categoryRef, amount_minor: signed.negate().toMinor() },
                  ],
                },
              },
              { onSuccess: onDone },
            )
          }}
        >
          {(form) => {
            const categoryRef = form.watch('categoryRef')
            const direction: Direction =
              accounts.find((row) => row.ref === categoryRef)?.kind === 'income'
                ? 'income'
                : 'expense'
            const income = direction === 'income'

            return (
              <>
                <Field label="Kind">
                  <SegmentGroup
                    block
                    value={direction}
                    options={[...directions]}
                    onValueChange={(next) => {
                      form.setValue(
                        'categoryRef',
                        accounts.find(
                          (row) => row.kind === (next === 'income' ? 'income' : 'expense'),
                        )?.ref ?? '',
                        { shouldDirty: true },
                      )
                    }}
                  />
                </Field>

                <Controller
                  control={form.control}
                  name="categoryRef"
                  render={({ field, fieldState }) => (
                    <Field label="Category" error={fieldState.error?.message}>
                      <SelectInput
                        value={field.value}
                        options={categoryOptions}
                        placeholder="pick a category"
                        onChange={(next) => {
                          field.onChange(next)
                        }}
                      />
                    </Field>
                  )}
                />

                <TextField<EntryFormValues>
                  name="note"
                  label="What was it"
                  placeholder="coffee, taxi, salary"
                />

                <Controller
                  control={form.control}
                  name="payeeRef"
                  render={({ field, fieldState }) => (
                    <Field
                      label={income ? 'Received from' : 'Paid to'}
                      error={fieldState.error?.message}
                    >
                      <SelectInput
                        value={field.value}
                        options={[
                          { label: 'No payee', value: '' },
                          ...payees.map((payee) => ({ label: payee.name, value: payee.ref })),
                        ]}
                        placeholder="nobody in particular"
                        onChange={(next) => {
                          field.onChange(next)
                        }}
                      />
                    </Field>
                  )}
                />

                <Controller
                  control={form.control}
                  name="accountRef"
                  render={({ field, fieldState }) => (
                    <Field
                      label={income ? 'Received in' : 'Paid from'}
                      error={fieldState.error?.message}
                    >
                      <SelectInput
                        value={field.value}
                        options={accountOptions}
                        placeholder="pick an account"
                        onChange={(next) => {
                          field.onChange(next)
                        }}
                      />
                    </Field>
                  )}
                />

                <TextField<EntryFormValues>
                  name="amount"
                  label="Amount"
                  placeholder="0"
                  inputMode="decimal"
                />
                <DateField<EntryFormValues> name="occurredOn" label="Day" />
              </>
            )
          }}
        </Form>

        {rejecting ? (
          <div className="border-border space-y-3 rounded-md border p-4">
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
            <div className="flex justify-end gap-2">
              <Button
                tone="quiet"
                onClick={() => {
                  setRejecting(false)
                }}
              >
                Keep it
              </Button>
              <Button tone="danger" loading={review.isPending} onClick={reject}>
                Reject capture
              </Button>
            </div>
          </div>
        ) : null}

        {review.error === null ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {review.error.message}
          </Text>
        )}
      </div>
    </Panel>
  )
}

/**
 * The document itself, before anything the intake guessed about it. It is fetched with the
 * credential and handed to the browser as a blob, because an `<a href>` would arrive unauthenticated.
 */

/** The rule a queued capture names in its draft, if any: a capture can also just be a photo. */
function ruleRefOf(draft: string | undefined): string {
  if (draft === undefined || draft === '') {
    return ''
  }

  try {
    const parsed = JSON.parse(draft) as { recurring_rule_ref?: unknown }

    return typeof parsed.recurring_rule_ref === 'string' ? parsed.recurring_rule_ref : ''
  } catch {
    return ''
  }
}
