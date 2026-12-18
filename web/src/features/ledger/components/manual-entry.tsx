import { useNavigate } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { UseFormReturn } from 'react-hook-form'

import type { Account, Payee } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { Form } from '@/shared/ui/primitives/form'
import { useDebounced } from '@/shared/ui/primitives/form/use-debounced'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { clearDraft, readDraft } from '@/shared/lib/draft'
import { accountKindLabel, isCategoryKind, isMoneyKind } from '@/shared/lib/account'
import {
  emptyEntryForm,
  entryPostings,
  entryResolver,
  type EntryFormValues,
} from '@/shared/lib/entry-form'
import { useSuggestion } from '@/features/rules'

import { useCreateEntry } from '../queries'
import { ManualFields, type Direction } from './new-entry-fields'

export function ManualEntry({
  accounts,
  payees,
  ready,
}: {
  accounts: readonly Account[]
  payees: readonly Payee[]
  ready: boolean
}) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const navigate = useNavigate()
  const money = useMoney()
  const post = useCreateEntry()
  const [draft] = useState(() => readDraft<EntryFormValues>())

  const categoriesOf = (kind: Direction) =>
    accounts
      .filter((account) => account.kind === kind)
      .map((account) => ({ label: account.name, value: account.ref }))

  // the account carries its kind: "Savings (asset)" says more than "Savings"
  const accountOptions = accounts
    .filter((account) => isMoneyKind(account.kind) && !account.archived)
    .map((account) => ({
      label: `${account.name} (${accountKindLabel(account.kind, t)})`,
      value: account.ref,
    }))

  if (!ready) {
    return (
      <Panel>
        <Text as="p" tone="muted" className="p-5 sm:p-6">
          {t('credential.loadingAccounts')}
        </Text>
      </Panel>
    )
  }

  return (
    <Panel>
      <PanelBody>
        <Form<EntryFormValues>
          defaultValues={{
            ...emptyEntryForm(undefined, {
              accountRef: accountOptions[0]?.value,
              categoryRef: categoriesOf('expense')[0]?.value,
            }),
            ...draft,
          }}
          resolver={entryResolver}
          submitLabel={t('entry.composeForm.post')}
          onCancel={() => {
            clearDraft()
            void navigate({ to: '/ledger' })
          }}
          onSubmit={(values) => {
            const income =
              accounts.find((row) => row.ref === values.lines[0]?.categoryRef)?.kind === 'income'

            post.mutate(
              {
                occurred_on: values.occurredOn,
                currency: money.scale.currency,
                note: values.note,
                ...(values.payeeRef === '' ? {} : { payee_ref: values.payeeRef }),
                postings: entryPostings(values, money.scale.units, income),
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

        {post.error === null ? null : (
          <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
            {apiError(post.error)}
          </Text>
        )}
      </PanelBody>
    </Panel>
  )
}

function CategorySuggestion({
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

  // a suggestion is a proposal, not a nudge: once it is taken or put aside, it stops asking
  const shown =
    suggested === undefined || suggested.ref === dismissed || suggested.ref === chosen
      ? undefined
      : suggested

  if (shown === undefined || offered === undefined) {
    return null
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Text as="span" tone="caption" className="text-accent truncate">
        {offered.why}
      </Text>
      <Button
        tone="ghost"
        size="sm"
        className="text-text-muted shrink-0 px-1.5 text-[0.75rem]"
        onClick={() => {
          onPick(shown.ref)
          setDismissed(shown.ref)
        }}
      >
        {t('entry.composeForm.use', { name: shown.name })}
      </Button>
      <button
        type="button"
        aria-label={t('entry.composeForm.dismissSuggestion')}
        className="text-text-faint hover:text-danger shrink-0"
        onClick={() => {
          setDismissed(shown.ref)
        }}
      >
        <X className="size-3.5" aria-hidden="true" strokeWidth={2} />
      </button>
    </div>
  )
}

/**
 * The payee is the shortcut: picking one writes the defaults it carries into the two refs below,
 * and both stay editable, because a default is a starting point and not a decision.
 */
