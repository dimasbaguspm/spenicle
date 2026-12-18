import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { isApiError } from '@/shared/api/error'
import { ActionBar } from '@/shared/ui/primitives/action-bar'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Button } from '@/shared/ui/primitives/button'
import { useMeta } from '@/shared/hooks/use-meta'
import { useSetup } from '../queries'
import { useSignIn } from '@/features/auth'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useApp, useAuth, useLocale } from '@/app/providers'
import { claimCurrencies, currencyLabel } from '@/shared/lib/currencies'
import { parseMoney } from '@/shared/lib/money'
import { CurrencyStep } from '../components/currency-step'
import { OpeningStep } from '../components/opening-step'
import { OwnerStep } from '../components/owner-step'
import { ReviewStep } from '../components/review-step'
import { WizardHeader } from '../components/wizard-header'
import { currencyCode, passwordProblem, steps, type Step } from '../model/steps'
import { namedOpenings, type OpeningDraft } from '../model/draft'

/**
 * Onboarding, in four decisions instead of one form. The instance boots protected — the process
 * generated a password and printed it once — so this runs behind a session, and the session is what
 * the first field buys: a browser that arrives holding nothing enters the password from the boot log
 * and the wizard exchanges it for the cookie the next three steps need. The instance is claimed at
 * the end, when the owner's own password replaces the printed one in the same transaction that locks
 * the base currency and posts the opening balances.
 *
 * Each step holds its own fields and nothing advances until that step is answerable, so a mistyped
 * amount is caught where it was typed instead of at the end. Going back keeps everything entered.
 */
export function SetupPage() {
  const { t } = useTranslation()
  const { language } = useLocale()
  const apiError = useApiError()
  const navigate = useNavigate()
  const { bootstrap } = useApp()
  const auth = useAuth()
  const meta = useMeta(auth.isAuthenticated)
  const finish = useSetup()
  const signIn = useSignIn()

  const [at, setAt] = useState<Step>('you')
  const [boot, setBoot] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [currency, setCurrency] = useState(bootstrap.base_currency)
  const [drafts, setDrafts] = useState<readonly OpeningDraft[]>([])

  // the claim write and the read beside it are root-only, so the first step is the door. A browser
  // whose remembered session the instance no longer honours answers `401` on that read, which is
  // the same as holding nothing: the field comes back instead of a form that cannot be sent
  const stale = isApiError(meta.error) && meta.error.status === 401
  const needsBoot = !auth.isAuthenticated || stale

  // the sheet decides what this instance can price, so the wizard offers exactly those codes; a
  // boot with no sheet yet (no network) falls back to the short list this build knows
  const options = useMemo(() => {
    const codes: readonly string[] =
      bootstrap.currencies.length === 0 ? claimCurrencies : bootstrap.currencies
    const offered = codes.map((code) => ({ label: currencyLabel(code, language), value: code }))

    return offered.some((row) => row.value === currency)
      ? offered
      : [{ label: currencyLabel(currency, language), value: currency }, ...offered]
  }, [bootstrap.currencies, currency, language])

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
    you:
      name.trim() !== '' &&
      passwordProblem(password) === undefined &&
      password === confirm &&
      (!needsBoot || boot.trim() !== ''),
    money: currencyCode.test(currency),
    start: startReady,
    review: true,
  }[at]

  const advance = () => {
    // the boot log password buys the session the rest of the wizard and the claim itself need; the
    // field only exists while this browser has no session, and a signed-in reload skips it
    if (at === 'you' && needsBoot) {
      signIn.mutate(boot.trim(), {
        onSuccess: () => {
          auth.signIn()
          setAt('money')
        },
      })

      return
    }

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
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 py-2 sm:gap-6 sm:py-4">
      <WizardHeader
        kicker={t('setup.kicker')}
        progress={t('setup.progress', {
          index: index + 1,
          total: steps.length,
          step: t(`setup.steps.${at}`),
        })}
        steps={steps.map((step) => t(`setup.steps.${step.id}`))}
        activeIndex={index}
        stepsLabel={t('setup.stepsLabel')}
      />

      <div className="mx-auto w-full max-w-2xl space-y-5">
        <div className="space-y-1.5">
          <Text as="h1" tone="display" className="text-[2rem] leading-[1.05] sm:text-[2.25rem]">
            {t('setup.title')}
          </Text>
          <Text as="p" tone="muted" className="max-w-prose leading-relaxed">
            {t('setup.description')}
          </Text>
        </div>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()

            if (ready) {
              advance()
            }
          }}
        >
          <Panel className="p-5 sm:p-7">
            {at === 'you' ? (
              <OwnerStep
                needsBoot={needsBoot}
                boot={boot}
                bootError={signIn.error === null ? undefined : apiError(signIn.error)}
                name={name}
                password={password}
                confirm={confirm}
                onBoot={setBoot}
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
                error={finish.error === null ? undefined : apiError(finish.error)}
              />
            ) : null}
          </Panel>

          <ActionBar>
            {index === 0 ? null : (
              <Button
                tone="quiet"
                onClick={back}
                leadingIcon={ArrowLeft}
                disabled={finish.isPending}
              >
                {t('common.back')}
              </Button>
            )}
            <Button
              type="submit"
              size="lg"
              loading={finish.isPending || signIn.isPending}
              trailingIcon={index === steps.length - 1 ? Check : ArrowRight}
              disabled={!ready || signIn.isPending}
              className="flex-1"
            >
              {index === steps.length - 1
                ? finish.isPending
                  ? t('setup.opening')
                  : t('setup.open')
                : t('common.continue')}
            </Button>
          </ActionBar>
        </form>
      </div>
    </div>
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
