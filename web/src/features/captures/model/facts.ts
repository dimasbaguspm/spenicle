import type { TFunction } from 'i18next'

import type { Account } from '@/shared/api/types'
import { accountKindLabel, isCategoryKind, isMoneyKind } from '@/shared/lib/account'
import { formatMoney } from '@/shared/lib/money'

import type { Draft } from './parse'

/**
 * The labels the panel above the form uses. Typed by hand rather than derived from the catalog, because
 * this file is pure and must stay callable without a translation instance.
 */
export type DraftFactKey =
  | 'capture.read.merchant'
  | 'capture.read.day'
  | 'capture.read.total'
  | 'capture.read.totalForeign'
  | 'capture.read.paidWith'
  | 'capture.read.reference'

/** The panel above the form: what was read, so a person verifies a figure instead of typing it. */
export function draftFacts(
  draft: Draft | undefined,
  unitsOf: (code: string) => number,
  currency: string,
  t: TFunction,
  currencies?: readonly string[],
): { label: string; value: string }[] {
  if (draft === undefined) {
    return []
  }

  const total =
    draft.totalMinor === '' ||
    (currencies !== undefined && draft.currency !== '' && !currencies.includes(draft.currency))
      ? ''
      : formatMoney(draft.totalMinor, unitsOf(draft.currency)).toDisplay(draft.currency)
  const foreign = draft.currency !== '' && draft.currency !== currency

  return [
    { label: t('capture.read.merchant'), value: draft.merchant },
    { label: t('capture.read.day'), value: draft.occurredOn },
    {
      label: t('capture.read.total'),
      value:
        total === '' ? '' : foreign ? t('capture.read.totalForeign', { total, currency }) : total,
    },
    { label: t('capture.read.paidWith'), value: draft.paymentMethod },
    { label: t('capture.read.reference'), value: draft.reference },
  ].filter((row) => row.value !== '')
}

/** The categories and accounts a draft may pick from, and the income account its kind implies. */
export function draftChoices(accounts: readonly Account[], t: TFunction) {
  return {
    categoryOptions: accounts
      .filter((account) => isCategoryKind(account.kind) && !account.archived)
      .map((account) => ({ label: account.name, value: account.ref })),
    accountOptions: accounts
      .filter((account) => isMoneyKind(account.kind) && !account.archived)
      .map((account) => ({
        label: `${account.name} (${accountKindLabel(account.kind, t)})`,
        value: account.ref,
      })),
    incomeRef: accounts.find((account) => account.kind === 'income')?.ref,
  }
}
