import { useNavigate } from '@tanstack/react-router'
import { Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { UseFormReturn } from 'react-hook-form'

import type { Account, Payee } from '@/shared/api/types'
import { ActionBar } from '@/shared/ui/primitives/action-bar'
import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { Form } from '@/shared/ui/primitives/form'
import { useDebounced } from '@/shared/ui/primitives/form/use-debounced'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { clearDraft, readDraft } from '@/shared/lib/draft'
import { isCategoryKind, isMoneyKind } from '@/shared/lib/account'
import {
  emptyEntryForm,
  entryPostings,
  entryResolver,
  type EntryFormValues,
} from '@/shared/lib/entry-form'
import { scaleForCurrency, type MoneyScale } from '@/shared/lib/money'
import { useSuggestion } from '@/features/rules'
import { AppearanceTile, resolveAppearance } from '@/features/appearance'

import { useCreateEntry } from '../queries'
import { ManualFields, type Direction, type EntryHints } from './new-entry-fields'

export function ManualEntry({
  accounts,
  payees,
  ready,
  values,
  hints,
  reference,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  accounts: readonly Account[]
  payees: readonly Payee[]
  ready: boolean
  /** a capture's prefilled values: provided means this form approves that capture */
  values?: EntryFormValues | undefined
  hints?: EntryHints | undefined
  reference?: { totalMinor: string; scale: MoneyScale } | undefined
  pending?: boolean | undefined
  error?: string | undefined
  onSubmit?: ((values: EntryFormValues) => void) | undefined
  onCancel?: (() => void) | undefined
}) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const navigate = useNavigate()
  const money = useMoney()
  const post = useCreateEntry()
  const [draft] = useState(() => (values === undefined ? readDraft<EntryFormValues>() : null))
  const defaultValues = values ?? {
    ...emptyEntryForm(undefined, {
      accountRef: accounts.find((account) => isMoneyKind(account.kind) && !account.archived)?.ref,
      currency: money.scale.currency,
    }),
    ...draft,
    currency: draft?.currency || money.scale.currency,
  }
  const busy = pending === true || post.isPending
  const message = error ?? (post.error === null ? undefined : apiError(post.error))
  const cancelDefault = () => {
    clearDraft()
    void navigate({ to: '/ledger' })
  }
  const cancel = onCancel ?? cancelDefault

  if (!ready) {
    return (
      <Panel>
        <Text as="p" tone="muted" className="p-5 sm:p-6">
          {t('credential.loadingAccounts')}
        </Text>
      </Panel>
    )
  }

  const custom = onSubmit !== undefined

  return (
    <Panel>
      <PanelBody>
        <Form<EntryFormValues>
          defaultValues={defaultValues}
          resolver={entryResolver}
          submitLabel={t('entry.composeForm.post')}
          footer={
            <ActionBar>
              <Button
                type="button"
                tone="quiet"
                onClick={() => {
                  cancel()
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={busy} disabled={busy} className="flex-1">
                {t('entry.composeForm.post')}
              </Button>
            </ActionBar>
          }
          onSubmit={(next) => {
            if (onSubmit !== undefined) {
              onSubmit(next)

              return
            }

            const selected = scaleForCurrency(next.currency || money.scale.currency, money.scale)

            post.mutate(
              {
                occurred_on: next.occurredOn,
                currency: selected.currency,
                note: next.note,
                ...(next.payeeRef === '' ? {} : { payee_ref: next.payeeRef }),
                postings: entryPostings(next, selected.units),
              },
              {
                onSuccess: () => {
                  clearDraft()
                  void navigate({ to: '/ledger' })
                },
              },
            )
          }}
        >
          {(form) => (
            <ManualFields
              form={form}
              accounts={accounts}
              payees={payees}
              scale={money.scale}
              hints={hints}
              reference={reference}
              persistDraft={!custom}
              renderSuggestion={({ direction, onPick }) => (
                <CategorySuggestion
                  form={form}
                  accounts={accounts}
                  direction={direction}
                  onPick={onPick}
                />
              )}
            />
          )}
        </Form>

        {message === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
            {message}
          </Text>
        )}
      </PanelBody>
    </Panel>
  )
}

export function CategorySuggestion({
  form,
  accounts,
  direction,
  onPick,
}: {
  form: UseFormReturn<EntryFormValues>
  accounts: readonly Account[]
  direction: Direction
  onPick: (ref: string) => void
}) {
  const { t } = useTranslation()
  const note = form.watch('note')
  const payeeRef = form.watch('payeeRef')
  const chosen = form.watch('lines')?.[0]?.categoryRef ?? ''
  const [typed, setTyped] = useState('')
  const [dismissed, setDismissed] = useState('')

  // one request per settled thought: the hint is the note once it says something, otherwise the
  // payee, and a keystroke in between is not worth a round trip
  useDebounced(`${payeeRef}|${note.trim()}`, setTyped, 400)

  const [hintPayee = '', hintText = ''] = typed.split('|')
  const asking = chosen === '' && (hintText.length >= 3 || hintPayee !== '')
  const answer = useSuggestion(
    asking ? { text: hintText, payee_ref: hintPayee, kind: direction } : {},
  )

  const offered = asking ? answer.data : undefined
  const suggested =
    offered === undefined
      ? undefined
      : accounts.find(
          (account) => account.ref === offered.account_ref && isCategoryKind(account.kind),
        )

  // a suggestion is a proposal, not a nudge: once it is taken or put aside for these inputs, it stops
  const key = suggested === undefined ? '' : `${typed}|${suggested.ref}`
  const shown =
    suggested === undefined || dismissed === key || suggested.ref === chosen ? undefined : suggested

  if (shown === undefined || offered === undefined) {
    return null
  }

  const reason =
    offered.tier === 'payee_default'
      ? t('entry.composeForm.suggestedFromPayee')
      : t('entry.composeForm.suggestedFromRule')
  const appearance = resolveAppearance(shown.metadata, {
    entity: 'account',
    kind: shown.kind,
    seed: shown.ref,
  })

  return (
    <output
      className="border-accent/35 bg-accent/8 flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
      aria-live="polite"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Sparkles
          className="text-accent mt-0.5 size-4 shrink-0"
          aria-hidden="true"
          strokeWidth={1.75}
        />
        <div className="min-w-0 space-y-1">
          <Text as="p" tone="caption" className="text-text-faint">
            {t('entry.composeForm.suggestedTitle')}
          </Text>
          <span className="flex min-w-0 items-center gap-2">
            <AppearanceTile value={appearance} name={shown.name} size="sm" />
            <Text as="p" tone="body" className="truncate font-medium">
              {shown.name}
            </Text>
          </span>
          <Text as="p" tone="caption" className="text-text-muted">
            {reason}
          </Text>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          tone="quiet"
          size="sm"
          className="min-h-10"
          onClick={() => {
            onPick(shown.ref)
          }}
        >
          {t('entry.composeForm.use', { name: shown.name })}
        </Button>
        <Button
          type="button"
          tone="ghost"
          size="sm"
          className="size-11 shrink-0 px-0 sm:size-10"
          aria-label={t('entry.composeForm.dismissSuggestion')}
          onClick={() => {
            setDismissed(key)
          }}
        >
          <X className="size-4" aria-hidden="true" strokeWidth={2} />
        </Button>
      </div>
    </output>
  )
}
