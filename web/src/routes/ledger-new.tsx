import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Controller, type UseFormReturn } from 'react-hook-form'

import type { Account, Payee } from '@/api/types'
import { BreakpointDesktop, useDesktop } from '@/components/primitives/breakpoint'
import { Button } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { SelectInput } from '@/components/primitives/select-input'
import { Form } from '@/components/primitives/form'
import { useDebounced } from '@/components/primitives/form/use-debounced'
import { useApiError } from '@/hooks/use-api-error'
import { useQueueCapture, type CaptureUpload } from '@/hooks/queries/use-captures'
import { useSuggestion } from '@/hooks/queries/use-rules'
import { useCreateEntry } from '@/hooks/queries/use-entries'
import { useMeta } from '@/hooks/queries/use-meta'
import { useSettings } from '@/hooks/queries/use-settings'
import { useApp } from '@/providers'
import { useMoney } from '@/hooks/use-money'
import { clearDraft, readDraft } from '@/lib/draft'
import { parseMoney } from '@/lib/money'
import {
  PhotoPanel,
  emptyEntryForm,
  entryResolver,
  isCategoryKind,
  isMoneyKind,
  ManualFields,
  IntakeProgress,
  type Direction,
  IntakeChooser,
  useNewEntryCopy,
  type Mode,
  VoicePanel,
  type EntryFormValues,
} from '@/modules'

/**
 * Three ways in, and a fourth that is not built yet. The list is the screen: typing posts an entry
 * now, a photo or a statement and a dictated line go to the intake queue where a person reviews
 * them, and voice is a text box with the keyboard's own dictation behind it until a transcription
 * rail exists. Nothing here writes a ledger entry on its own except the form.
 */

/**
 * A desk opens the form and keeps the three intakes in a rail beside it, so switching is one click
 * and never a page change. A phone has no room for both: it asks which way in first, big enough to
 * hit with a thumb, and the chosen intake replaces the question. The choice lives in the URL either
 * way, so a camera shortcut is still one link — and Swap walks the three in a circle, so a phone
 * changes method without changing screen and the chooser is never behind a dead end.
 */
type Handoff = {
  kind: 'photo' | 'voice'
  /** what was handed over, kept so a failure re-sends the same file and not a second photograph */
  body: CaptureUpload
}

export function NewEntryPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useNewEntryCopy()
  const { mode } = useSearch({ from: '/ledger/new' })
  const navigate = useNavigate({ from: '/ledger/new' })
  const meta = useMeta()
  const desktop = useDesktop()
  const money = useMoney()
  const settings = useSettings()
  const app = useApp()
  const intake = useQueueCapture()
  const [sent, setSent] = useState<Handoff>()

  const active: Mode = mode === 'choose' && desktop ? 'manual' : mode
  // a phone hands the screen to the lens and the microphone; a desk keeps its header and its rail
  const immersive = !desktop && (active === 'photo' || active === 'voice')
  const maxBytes = app.bootstrap.artifact_max_bytes ?? 0
  const extractionEnabled = settings.data?.extraction_enabled === true

  // one control, three ways in: the swap circles the intakes, and a replace keeps the history one
  // step long, so Back returns to the ledger rather than to the previous method
  const order: readonly Mode[] = ['photo', 'voice', 'choose']
  const swapTo = (current: Mode): Mode => {
    const at = order.indexOf(current)

    return order[(at + 1) % order.length] ?? 'photo'
  }

  const pick = (next: Mode) => {
    void navigate({ to: '/ledger/new', search: { mode: next }, replace: true })
  }

  const hand = (kind: Handoff['kind'], body: CaptureUpload) => {
    setSent({ kind, body })
    intake.mutate(body, {
      onSuccess: (capture) => {
        void navigate({ to: '/manage/captures/$ref', params: { ref: capture.ref } })
      },
    })
  }

  // the intake we came from is the screen to go back to: the file is still in hand, so one tap
  // resends it instead of making someone take a second photograph of the same receipt
  const back = () => {
    intake.reset()
    setSent(undefined)
  }

  return (
    <div className="space-y-6">
      {immersive ? null : <PageHeader {...copy} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <div className="min-w-0 space-y-3">
          {mode === 'choose' || desktop || immersive ? null : (
            <Button
              tone="quiet"
              size="sm"
              onClick={() => {
                pick('choose')
              }}
            >
              {t('entry.intake.anotherWay')}
            </Button>
          )}

          {active === 'choose' ? <IntakeChooser active={active} onPick={pick} big /> : null}

          {active === 'manual' ? (
            <ManualEntry
              accounts={meta.data?.accounts ?? []}
              payees={meta.data?.payees ?? []}
              ready={meta.isSuccess}
            />
          ) : null}

          {active === 'photo' ? (
            sent?.kind === 'photo' ? (
              <IntakeProgress
                kind="photo"
                error={intake.error === null ? undefined : apiError(intake.error)}
                onRetry={() => {
                  hand(sent.kind, sent.body)
                }}
                onBack={back}
              />
            ) : (
              <PhotoPanel
                maxBytes={maxBytes}
                extractionEnabled={extractionEnabled}
                onSwap={() => {
                  pick(swapTo(active))
                }}
                onSend={(file) => {
                  hand('photo', {
                    file,
                    kind: file.type.startsWith('image/') ? 'image' : 'statement',
                  })
                }}
              />
            )
          ) : null}

          {active === 'voice' ? (
            sent?.kind === 'voice' ? (
              <IntakeProgress
                kind="voice"
                error={intake.error === null ? undefined : apiError(intake.error)}
                onRetry={() => {
                  hand(sent.kind, sent.body)
                }}
                onBack={back}
              />
            ) : (
              <VoicePanel
                currency={money.scale.currency}
                onSwap={() => {
                  pick(swapTo(active))
                }}
                onSend={(text) => {
                  hand('voice', { kind: 'manual', rawText: text })
                }}
              />
            )
          ) : null}
        </div>

        <BreakpointDesktop>
          <div className="space-y-2">
            <Text
              as="p"
              tone="caption"
              decoration="uppercase"
              className="text-text-faint tracking-[0.14em]"
            >
              {t('credential.anotherWay')}
            </Text>
            <IntakeChooser active={active} onPick={pick} />
          </div>
        </BreakpointDesktop>
      </div>
    </div>
  )
}

function ManualEntry({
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
  const desktop = useDesktop()
  const [draft] = useState(() => readDraft<EntryFormValues>())

  const categoriesOf = (kind: Direction) =>
    accounts
      .filter((account) => account.kind === kind)
      .map((account) => ({ label: account.name, value: account.ref }))

  // the account carries its kind: "Savings (asset)" says more than "Savings"
  const accountOptions = accounts
    .filter((account) => isMoneyKind(account.kind) && !account.archived)
    .map((account) => ({ label: `${account.name} (${account.kind})`, value: account.ref }))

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
            const amount = parseMoney(values.amount, money.scale.units)

            if (amount.sign() === 0) {
              return
            }

            const income = accounts.find((row) => row.ref === values.categoryRef)?.kind === 'income'
            const signed = income ? amount : amount.negate()

            post.mutate(
              {
                occurred_on: values.occurredOn,
                currency: money.scale.currency,
                note: values.note,
                ...(values.payeeRef === '' ? {} : { payee_ref: values.payeeRef }),
                postings: [
                  { account_ref: values.accountRef, amount_minor: signed.toMinor() },
                  { account_ref: values.categoryRef, amount_minor: signed.negate().toMinor() },
                ],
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
              desktop={desktop}
              renderCategory={({ direction, options }) => (
                <CategoryField
                  form={form}
                  accounts={accounts}
                  direction={direction}
                  options={options}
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

/**
 * The fields, in the order the device deserves. Both orders are the same seven elements, so this
 * is a reordering and never a second form; `kind` and `amount` are the two that move.
 */

function CategoryField({
  form,
  accounts,
  direction,
  options,
}: {
  form: UseFormReturn<EntryFormValues>
  accounts: readonly Account[]
  direction: Direction
  options: { label: string; value: string }[]
}) {
  const { t } = useTranslation()
  const note = form.watch('note')
  const payeeRef = form.watch('payeeRef')
  const chosen = form.watch('categoryRef')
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

  return (
    <Controller
      control={form.control}
      name="categoryRef"
      render={({ field, fieldState }) => (
        <Field
          label={t('entry.composeForm.category')}
          error={fieldState.error === undefined ? undefined : t(fieldState.error.message as never)}
        >
          <div className="space-y-1.5">
            <SelectInput
              value={field.value}
              options={options}
              placeholder={t('entry.composeForm.pickCategory')}
              title={t('entry.composeForm.category')}
              onChange={(next) => {
                field.onChange(next)
              }}
            />

            {shown === undefined || offered === undefined ? null : (
              <div className="flex min-w-0 items-center gap-2">
                <Text as="span" tone="caption" className="text-accent truncate">
                  {offered.why}
                </Text>
                <Button
                  tone="ghost"
                  size="sm"
                  className="text-text-muted shrink-0 px-1.5 text-[0.75rem]"
                  onClick={() => {
                    field.onChange(shown.ref)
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
            )}
          </div>
        </Field>
      )}
    />
  )
}

/**
 * The payee is the shortcut: picking one writes the defaults it carries into the two refs below,
 * and both stay editable, because a default is a starting point and not a decision.
 */
