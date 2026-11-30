import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'

import { queryClient } from '@/api/query'
import { openLedger } from '@/api/setup'
import { Gate } from '@/components/layouts'
import { Button } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { PasswordInput } from '@/components/primitives/password-input'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { useMeta } from '@/hooks/queries/use-meta'
import { claimCurrencies } from '@/lib/currencies'
import { formatMoney, parseMoney } from '@/lib/money'
import { cn } from '@/lib/cn'
import { useApp } from '@/providers'

/** An ISO 4217 code as a person types it: three letters, no digits, no dashes. */
const currencyCode = /^[A-Z]{3}$/

const passwordMin = 12

type Step = 'you' | 'money' | 'start' | 'review'

const steps: readonly { id: Step; label: string }[] = [
  { id: 'you', label: 'You' },
  { id: 'money', label: 'The ledger' },
  { id: 'start', label: 'Starting point' },
  { id: 'review', label: 'Open it' },
]

/** One opening balance being typed: the amount stays a string until it is submitted. */
type Draft = {
  key: number
  name: string
  kind: 'asset' | 'liability'
  amount: string
}

const emptyDraft = (key: number): Draft => ({ key, name: '', kind: 'asset', amount: '' })

/**
 * Onboarding, in four decisions instead of one form. The instance boots protected — the process
 * generated a password and printed it once — so this runs behind a session and ends with the
 * owner's own password replacing the printed one, in the same transaction that locks the base
 * currency and posts the opening balances.
 *
 * Each step holds its own fields and nothing advances until that step is answerable, so a
 * mistyped amount is caught where it was typed instead of at the end. Going back keeps
 * everything already entered.
 */
export function SetupPage() {
  const navigate = useNavigate()
  const { bootstrap } = useApp()
  const meta = useMeta()

  const [at, setAt] = useState<Step>('you')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [currency, setCurrency] = useState(bootstrap.base_currency)
  const [drafts, setDrafts] = useState<readonly Draft[]>([])
  const [nextKey, setNextKey] = useState(1)

  // the sheet decides what this instance can price, so the wizard offers exactly those codes; a
  // boot with no sheet yet (no network) falls back to the short list this build knows
  const options = useMemo(() => {
    const known = new Map<string, string>(claimCurrencies.map((row) => [row.value, row.label]))
    const offered: { label: string; value: string }[] =
      bootstrap.currencies.length === 0
        ? claimCurrencies.map((row) => ({ label: row.label, value: row.value }))
        : bootstrap.currencies.map((code) => ({ label: known.get(code) ?? code, value: code }))

    return offered.some((row) => row.value === currency)
      ? offered
      : [{ label: currency, value: currency }, ...offered]
  }, [bootstrap.currencies, currency])

  const units = meta.data?.currencies.find((row) => row.code === currency)?.minor_units ?? 2
  const minorOf = (amount: string): string | undefined => {
    if (amount.trim() === '') {
      return undefined
    }

    try {
      return parseMoney(amount, units).toMinor()
    } catch {
      return undefined
    }
  }

  const usable = drafts.filter((draft) => draft.name.trim() !== '')
  const startReady = usable.every(
    (draft) => draft.name.trim() !== '' && minorOf(draft.amount) !== undefined,
  )

  const finish = useMutation({
    mutationFn: async () =>
      openLedger({
        name: name.trim(),
        password,
        base_currency: currency,
        accounts: usable.map((draft) => ({
          name: draft.name.trim(),
          kind: draft.kind,
          opening_balance_minor: minorOf(draft.amount) ?? '0',
        })),
      }),
    onSuccess: async () => {
      // the ledger is open now, so nothing the shell cached about a fresh boot is true
      await queryClient.invalidateQueries()
      void navigate({ to: '/welcome' })
    },
  })

  const index = steps.findIndex((step) => step.id === at)
  const ready = {
    you: name.trim() !== '' && password.length >= passwordMin && password === confirm,
    money: currencyCode.test(currency),
    start: startReady,
    review: true,
  }[at]

  const advance = () => {
    const next = steps[index + 1]
    if (next === undefined) {
      finish.mutate()

      return
    }

    setAt(next.id)
  }

  const back = () => {
    const previous = steps[index - 1]
    if (previous !== undefined) {
      setAt(previous.id)
    }
  }

  return (
    <Gate
      title="Set this ledger up"
      description="Four decisions, then the ledger is yours. Nothing here can be undone later: the currency and the opening balances are locked the moment it opens."
      aside={<Progress at={index} />}
    >
      <form
        className="space-y-7"
        onSubmit={(event) => {
          event.preventDefault()

          if (ready) {
            advance()
          }
        }}
      >
        {at === 'you' ? (
          <section className="space-y-4">
            <Field label="What should this ledger be called?">
              <TextInput
                name="owner-name"
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                }}
              />
            </Field>
            <Field label="Your new password">
              <PasswordInput
                name="new-password"
                value={password}
                autoComplete="new-password"
                placeholder={`${String(passwordMin)} characters or more`}
                onChange={(event) => {
                  setPassword(event.target.value)
                }}
              />
            </Field>
            <Field
              label="Once more"
              error={
                confirm !== '' && confirm !== password ? 'The two passwords differ.' : undefined
              }
            >
              <PasswordInput
                name="confirm-password"
                value={confirm}
                autoComplete="new-password"
                placeholder="The same password again"
                onChange={(event) => {
                  setConfirm(event.target.value)
                }}
              />
            </Field>
            <Note>
              This replaces the password the boot printed to the container log. Keep it here, in a
              password manager: there is no reset that does not also cost the sealed receipts.
            </Note>
          </section>
        ) : null}

        {at === 'money' ? (
          <section className="space-y-4">
            <Field label="What is the ledger kept in?">
              <SelectInput
                value={currency}
                options={options}
                placeholder="pick a currency"
                onChange={(next) => {
                  setCurrency(next)
                }}
              />
            </Field>
            <Note>
              Every balance is reported in this currency and every foreign amount is converted into
              it at the rate of its own day. It is fixed once the instance opens — pick the one you
              are paid in, not the one you save in.
            </Note>
          </section>
        ) : null}

        {at === 'start' ? (
          <section className="space-y-4">
            <Text as="p" tone="muted" className="text-sm">
              What you already have, so the first balance is true. Leave this empty and the ledger
              starts at zero.
            </Text>

            {drafts.length === 0 ? (
              <Text as="p" tone="caption" className="text-text-faint">
                No accounts yet.
              </Text>
            ) : (
              <ul className="space-y-3">
                {drafts.map((draft) => (
                  <li
                    key={draft.key}
                    className="border-border grid gap-3 rounded-md border p-3 sm:grid-cols-[1fr_9rem_9rem_auto]"
                  >
                    <Field label="Account">
                      <TextInput
                        name={`account-${String(draft.key)}`}
                        placeholder="Cash, Card, Bank"
                        value={draft.name}
                        onChange={(event) => {
                          setDrafts(rename(drafts, draft.key, event.target.value))
                        }}
                      />
                    </Field>
                    <Field label="Kind">
                      <SelectInput
                        value={draft.kind}
                        options={kinds}
                        onChange={(next) => {
                          setDrafts(
                            rekind(drafts, draft.key, next === 'liability' ? 'liability' : 'asset'),
                          )
                        }}
                      />
                    </Field>
                    <Field label={`Opening (${currency})`}>
                      <TextInput
                        name={`amount-${String(draft.key)}`}
                        inputMode="decimal"
                        placeholder="0.00"
                        value={draft.amount}
                        onChange={(event) => {
                          setDrafts(reamount(drafts, draft.key, event.target.value))
                        }}
                      />
                    </Field>
                    <div className="flex items-end">
                      <Button
                        tone="quiet"
                        size="sm"
                        aria-label={`Remove ${draft.name === '' ? 'this account' : draft.name}`}
                        onClick={() => {
                          setDrafts(drafts.filter((row) => row.key !== draft.key))
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <Button
              tone="quiet"
              size="sm"
              leadingIcon={Plus}
              onClick={() => {
                setDrafts([...drafts, emptyDraft(nextKey)])
                setNextKey(nextKey + 1)
              }}
            >
              Add an account
            </Button>

            {!startReady ? (
              <Text as="p" tone="caption" className="text-danger" role="alert">
                Every account needs an amount. Write 0 if it holds nothing.
              </Text>
            ) : null}

            <Note>
              A liability (a card, a loan) is money you owe: give it the amount outstanding and the
              ledger opens with the debt already in it.
            </Note>
          </section>
        ) : null}

        {at === 'review' ? (
          <section className="space-y-5">
            <dl className="divide-border divide-y">
              <Row label="Ledger" value={name.trim()} />
              <Row label="Base currency" value={currency} />
              <Row
                label="Starting accounts"
                value={
                  usable.length === 0
                    ? 'none — the ledger starts at zero'
                    : usable
                        .map(
                          (draft) =>
                            `${draft.name.trim()} · ${formatMoney(minorOf(draft.amount) ?? '0', units).toDisplay()} ${currency}`,
                        )
                        .join('\n')
                }
              />
            </dl>
            {finish.error === null ? null : (
              <Text as="p" tone="caption" className="text-danger" role="alert">
                {finish.error?.message}
              </Text>
            )}
            <Note>
              Opening the ledger locks the currency and posts one balanced entry per account. After
              this, money only moves through entries.
            </Note>
          </section>
        ) : null}

        <div className="border-border flex items-center gap-3 border-t pt-6">
          {index === 0 ? null : (
            <Button tone="quiet" onClick={back} leadingIcon={ArrowLeft} disabled={finish.isPending}>
              Back
            </Button>
          )}
          <Button
            type="submit"
            size="lg"
            loading={finish.isPending}
            trailingIcon={index === steps.length - 1 ? Check : ArrowRight}
            disabled={!ready}
            className="flex-1"
          >
            {index === steps.length - 1
              ? finish.isPending
                ? 'Opening'
                : 'Open the ledger'
              : 'Continue'}
          </Button>
        </div>
      </form>
    </Gate>
  )
}

const kinds: { label: string; value: string }[] = [
  { label: 'Asset — cash, bank', value: 'asset' },
  { label: 'Liability — card, loan', value: 'liability' },
]

function rename(drafts: readonly Draft[], key: number, name: string): readonly Draft[] {
  return drafts.map((draft) => (draft.key === key ? { ...draft, name } : draft))
}

function rekind(drafts: readonly Draft[], key: number, kind: Draft['kind']): readonly Draft[] {
  return drafts.map((draft) => (draft.key === key ? { ...draft, kind } : draft))
}

function reamount(drafts: readonly Draft[], key: number, amount: string): readonly Draft[] {
  return drafts.map((draft) => (draft.key === key ? { ...draft, amount } : draft))
}

/** The four steps as a list, the ones behind ticked and the current one lit. */
function Progress({ at }: { at: number }) {
  return (
    <ol className="max-w-xs space-y-3 text-xs">
      {steps.map((step, index) => {
        const done = index < at
        const now = index === at

        return (
          <li key={step.id} className="flex items-center gap-3">
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[0.625rem]',
                done && 'border-accent text-accent',
                now && 'border-accent bg-accent text-surface',
                !done && !now && 'border-border text-text-faint',
              )}
            >
              {done ? <Check className="size-3" /> : index + 1}
            </span>
            <span
              className={cn('tracking-[0.08em] uppercase', now ? 'text-text' : 'text-text-faint')}
            >
              {step.label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-2.5">
      <dt className="text-text-faint text-[0.5625rem] tracking-[0.16em] whitespace-nowrap uppercase">
        {label}
      </dt>
      <dd className="text-text text-right text-sm whitespace-pre-line">{value}</dd>
    </div>
  )
}

function Note({ children }: { children: ReactNode }) {
  return (
    <Text as="p" tone="caption" className="text-text-faint">
      {children}
    </Text>
  )
}
