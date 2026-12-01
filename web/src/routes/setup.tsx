import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Gate } from '@/components/layouts'
import { ActionBar } from '@/components/primitives/action-bar'
import { Text } from '@/components/primitives/text'
import { Button } from '@/components/primitives/button'
import { useMeta } from '@/hooks/queries/use-meta'
import { useSetup } from '@/hooks/queries/use-setup'
import { useApp } from '@/providers'
import { claimCurrencies } from '@/lib/currencies'
import { parseMoney } from '@/lib/money'
import {
  CurrencyStep,
  OpeningStep,
  OwnerStep,
  ReviewStep,
  SetupProgress,
  currencyCode,
  namedOpenings,
  passwordProblem,
  steps,
  type OpeningDraft,
  type Step,
} from '@/modules'

/**
 * Onboarding, in four decisions instead of one form. The instance boots protected — the process
 * generated a password and printed it once — so this runs behind a session and ends with the
 * owner's own password replacing the printed one, in the same transaction that locks the base
 * currency and posts the opening balances.
 *
 * Each step holds its own fields and nothing advances until that step is answerable, so a mistyped
 * amount is caught where it was typed instead of at the end. Going back keeps everything entered.
 */
export function SetupPage() {
  const navigate = useNavigate()
  const { bootstrap } = useApp()
  const meta = useMeta()
  const finish = useSetup()

  const [at, setAt] = useState<Step>('you')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [currency, setCurrency] = useState(bootstrap.base_currency)
  const [drafts, setDrafts] = useState<readonly OpeningDraft[]>([])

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
  const openings = namedOpenings(drafts)
  const startReady = openings.every((draft) => minorOf(draft.amount, units) !== undefined)

  const claim = () => {
    finish.mutate(
      {
        name: name.trim(),
        password,
        base_currency: currency,
        accounts: openings.map((draft) => ({
          name: draft.name.trim(),
          kind: draft.kind,
          opening_balance_minor: minorOf(draft.amount, units) ?? '0',
        })),
      },
      {
        onSuccess: () => {
          void navigate({ to: '/welcome' })
        },
      },
    )
  }

  const index = steps.findIndex((step) => step.id === at)
  const ready = {
    you: name.trim() !== '' && passwordProblem(password) === undefined && password === confirm,
    money: currencyCode.test(currency),
    start: startReady,
    review: true,
  }[at]

  const advance = () => {
    const next = steps[index + 1]
    if (next === undefined) {
      claim()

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
      aside={<SetupProgress at={index} />}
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
          <OwnerStep
            name={name}
            password={password}
            confirm={confirm}
            onName={setName}
            onPassword={setPassword}
            onConfirm={setConfirm}
          />
        ) : null}

        {at === 'money' ? (
          <CurrencyStep currency={currency} options={options} onChange={setCurrency} />
        ) : null}

        {at === 'start' ? (
          <OpeningStep
            drafts={drafts}
            currency={currency}
            ready={startReady}
            onChange={setDrafts}
          />
        ) : null}

        {at === 'review' ? (
          <ReviewStep
            name={name}
            currency={currency}
            openings={openings}
            units={units}
            error={finish.error?.message}
          />
        ) : null}

        <ActionBar
          className="pt-4"
          hint={
            <Text as="p" tone="caption" className="text-text-faint truncate">
              {`${String(index + 1)} of ${String(steps.length)} · ${steps[index]?.label ?? ''}`}
            </Text>
          }
        >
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
        </ActionBar>
      </form>
    </Gate>
  )
}

/** A typed amount as minor units, or nothing when it cannot be read at this currency's scale. */
function minorOf(amount: string, units: number): string | undefined {
  if (amount.trim() === '') {
    return undefined
  }

  try {
    return parseMoney(amount, units).toMinor()
  } catch {
    return undefined
  }
}
