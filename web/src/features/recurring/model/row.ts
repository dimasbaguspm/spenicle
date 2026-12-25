import type { TFunction } from 'i18next'

import type { Account, Payee } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { formatMoney, scaleForCurrency, type MoneyScale } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'

/**
 * The fields a rule row reads. `category_ref`, `day_of_month` and `ends_on` are omitted from the
 * wire type when a rule leaves them unset, so a row treats them as optional.
 */
export type RecurringLike = {
  ref: string
  payee_ref: string
  account_ref: string
  amount_minor: string
  currency: string
  cadence: string
  next_due_on: string
  state: string
  category_ref?: string | undefined
  interval_n?: number | undefined
  day_of_month?: number | undefined
  business_day_shift?: string | undefined
}

/** One rule as a row renders it: who it pays, how often, when it is next due, and whether it runs. */
export type RecurringRow = {
  ref: string
  title: string
  caption: string
  amount: string
  schedule: string
  nextDue: string
  state: string
  tone: string
  running: boolean
}

const muted = 'text-text-muted'

/** state decides the colour; one the API adds later stays muted instead of unstyled. */
const tones: Record<string, string> = {
  active: 'text-success',
  paused: 'text-warning',
  suggested: 'text-info',
  ended: 'text-text-faint',
}

const stateKeys: Record<
  string,
  'status.active' | 'status.paused' | 'status.suggested' | 'status.ended'
> = {
  active: 'status.active',
  paused: 'status.paused',
  suggested: 'status.suggested',
  ended: 'status.ended',
}

const cadenceKeys: Record<
  string,
  | 'recurring.cadence.daily'
  | 'recurring.cadence.weekly'
  | 'recurring.cadence.monthly'
  | 'recurring.cadence.yearly'
> = {
  daily: 'recurring.cadence.daily',
  weekly: 'recurring.cadence.weekly',
  monthly: 'recurring.cadence.monthly',
  yearly: 'recurring.cadence.yearly',
}

/** `Every month on day 20, the next business day`, or as little as the cadence alone. */
function scheduleOf(rule: RecurringLike, t: TFunction): string {
  const key = cadenceKeys[rule.cadence]
  const base = key === undefined ? rule.cadence : t(key)
  const shift =
    rule.business_day_shift === 'next'
      ? t('recurring.cadence.shiftNext')
      : rule.business_day_shift === 'prev'
        ? t('recurring.cadence.shiftPrev')
        : ''

  if (rule.cadence === 'monthly' && rule.day_of_month !== undefined) {
    return t('recurring.cadence.onDay', { base, day: rule.day_of_month, shift })
  }

  if (rule.cadence === 'weekly' && rule.interval_n !== undefined && rule.interval_n > 1) {
    return t('recurring.cadence.everyWeeks', { base, count: rule.interval_n })
  }

  return base
}

/** the payee names the rule; the category and the account say where it lands */
function captionOf(
  payee: Payee | undefined,
  category: Account | undefined,
  account: Account | undefined,
  t: TFunction,
): string {
  return [
    payee === undefined
      ? t('recurring.form.nobody')
      : (category?.name ?? t('recurring.detail.uncategorised')),
    account?.name ?? absent,
  ].join(' - ')
}
export function recurringRow(
  rule: RecurringLike,
  payees: readonly Payee[],
  accounts: readonly Account[],
  scale: MoneyScale,
  t: TFunction,
): RecurringRow {
  const payee = payees.find((row) => row.ref === rule.payee_ref)
  const category = accounts.find((row) => row.ref === rule.category_ref)
  const account = accounts.find((row) => row.ref === rule.account_ref)

  return {
    ref: rule.ref,
    title: payee?.name ?? t('recurring.rule'),
    caption: captionOf(payee, category, account, t),
    amount: formatMoney(rule.amount_minor, scaleForCurrency(rule.currency, scale).units).toDisplay(
      rule.currency,
    ),
    schedule: scheduleOf(rule, t),
    nextDue: formatDate(rule.next_due_on, DateFormat.Iso),
    state:
      rule.state === ''
        ? absent
        : stateKeys[rule.state] === undefined
          ? rule.state
          : t(stateKeys[rule.state] ?? 'status.active'),
    tone: tones[rule.state] ?? muted,
    running: rule.state === 'active',
  }
}
