import type { TFunction } from 'i18next'

import type { Account, Payee } from '@/api/types'
import { isCategoryKind, isMoneyKind } from '@/lib/account'
import { emptyEntryForm, type EntryFormValues } from '@/lib/entry-form'
import { formatMoney } from '@/lib/money'

/**
 * What the rail answered, as `draft_json` carries it: the whole report result, `data` included.
 * Everything here is a suggestion for the review form, so a field the rail could not read stays
 * empty rather than becoming a guess a person has to notice and undo.
 */
export type Draft = {
  merchant: string
  occurredOn: string
  currency: string
  totalMinor: string
  paymentMethod: string
  reference: string
  /** the line items as the document printed them, so the note can hold what was bought */
  items: readonly string[]
  /** a refund is money in: the document's own sign decides the form's direction */
  income: boolean
  valid: boolean
  violations: readonly string[]
}

/** The rail's answer is text or nothing, and every call site wants a string. */
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

type RawResult = {
  data?: unknown
  valid?: unknown
  violations?: readonly { pointer?: unknown; error?: unknown }[]
}

/** an integer in minor units, or nothing: a grouped or decimal figure is refused, not rounded */
const minorOf = (value: unknown): string => {
  const raw = text(value)

  return /^-?\d+$/.test(raw) ? raw : ''
}

const violationOf = (row: { pointer?: unknown; error?: unknown }): string =>
  [text(row.pointer), text(row.error)].filter((part) => part !== '').join(' ')

export function parseDraft(json: string | undefined): Draft | undefined {
  if (json === undefined || json === '') {
    return undefined
  }

  let raw: RawResult

  try {
    raw = JSON.parse(json) as RawResult
  } catch {
    return undefined
  }

  if (raw.data === null || typeof raw.data !== 'object') {
    return undefined
  }

  const row = raw.data as Record<string, unknown>
  const items = Array.isArray(row.items) ? row.items : []

  return {
    merchant: text(row.merchant),
    items: items
      .map((item) => {
        const line = (item ?? {}) as Record<string, unknown>
        const name = text(line.description)
        const quantity = typeof line.quantity === 'number' ? line.quantity : 1

        return name === '' ? '' : quantity > 1 ? `${name} x${quantity}` : name
      })
      .filter((line) => line !== ''),
    income: text(row.total).startsWith('-'),
    occurredOn: text(row.occurred_on),
    currency: text(row.currency).toUpperCase(),
    totalMinor: minorOf(row.total),
    paymentMethod: text(row.payment_method),
    reference: text(row.reference),
    valid: raw.valid !== false,
    violations: (raw.violations ?? [])
      .map((entry) => violationOf(entry))
      .filter((line) => line !== ''),
  }
}

/** a day the ledger can carry: an ISO calendar day, never a timestamp */
const dayOf = (value: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '')

/**
 * What the form starts with when a rail answered: the figures the document printed, and nothing that
 * would be a guess. A merchant is not matched to a payee, a payment method is not matched to an
 * account and a category is not invented, because a confirmation step that has already decided is a
 * step nobody reads. The form asks, and its validation refuses to post until it is answered.
 */
export type DraftPrefill = {
  amount?: string
  occurredOn?: string
  note?: string
}

/** What the rail's suggestion answered, kept structural so the pure matcher needs no API import. */
export type DraftSuggestion = {
  account_ref: string
  tier?: string | undefined
}

/** Where each prefilled reference came from, so the form can say why a field is already answered. */
export type DraftRefSources = {
  payee: 'matched' | ''
  account: 'payment' | 'payeeDefault' | ''
  category: 'payeeDefault' | 'rule' | 'fallback' | ''
}

export type DraftRefs = {
  payeeRef: string
  accountRef: string
  categoryRef: string
  sources: DraftRefSources
}

export const emptyDraftRefs: DraftRefs = {
  payeeRef: '',
  accountRef: '',
  categoryRef: '',
  sources: { payee: '', account: '', category: '' },
}

const normal = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** A saved payee matches when the names agree after case and punctuation are folded. */
export function matchPayee(merchant: string, payees: readonly Payee[]): Payee | undefined {
  const wanted = normal(merchant)

  if (wanted === '') {
    return undefined
  }

  return payees.find((payee) => !payee.archived && normal(payee.name) === wanted)
}

/** The receipt's payment method is a hint: match account names, preferring the longest one named. */
export function matchPaymentAccount(
  method: string,
  accounts: readonly Account[],
): Account | undefined {
  const wanted = normal(method)

  if (wanted === '') {
    return undefined
  }

  const tokens = wanted.split(' ')
  const candidates = accounts
    .filter((account) => !account.archived && isMoneyKind(account.kind))
    .map((account) => ({ account, name: normal(account.name) }))
    .filter(
      ({ name }) =>
        name.length >= 2 &&
        (wanted === name ||
          tokens.includes(name) ||
          wanted.startsWith(`${name} `) ||
          name.startsWith(`${wanted} `)),
    )
    .toSorted((left, right) => right.name.length - left.name.length)

  return candidates[0]?.account
}

/**
 * The refs the draft form can answer before a person touches it: the saved payee by merchant,
 * the account by payment method (then the payee default), and the category from the instance's
 * deterministic suggestion (then the payee default). Anything uncertain stays empty.
 */
export function draftRefs({
  draft,
  payees,
  accounts,
  suggestion,
}: {
  draft: Draft | undefined
  payees: readonly Payee[]
  accounts: readonly Account[]
  suggestion?: DraftSuggestion | undefined
}): DraftRefs {
  if (draft === undefined) {
    return emptyDraftRefs
  }

  const direction = draft.income ? 'income' : 'expense'
  const payee = matchPayee(draft.merchant, payees)
  const payeeAccount =
    payee?.default_account_ref === undefined
      ? undefined
      : accounts.find(
          (account) =>
            account.ref === payee.default_account_ref &&
            !account.archived &&
            isMoneyKind(account.kind),
        )
  const paymentAccount = matchPaymentAccount(draft.paymentMethod, accounts)
  const account = paymentAccount ?? payeeAccount
  const suggested =
    suggestion === undefined
      ? undefined
      : accounts.find(
          (candidate) =>
            candidate.ref === suggestion.account_ref &&
            !candidate.archived &&
            isCategoryKind(candidate.kind) &&
            candidate.kind === direction,
        )
  const payeeCategory =
    payee?.default_category_ref === undefined
      ? undefined
      : accounts.find(
          (candidate) =>
            candidate.ref === payee.default_category_ref &&
            !candidate.archived &&
            isCategoryKind(candidate.kind) &&
            candidate.kind === direction,
        )
  const category = suggested ?? payeeCategory

  return {
    payeeRef: payee?.ref ?? '',
    accountRef: account?.ref ?? '',
    categoryRef: category?.ref ?? '',
    sources: {
      payee: payee === undefined ? '' : 'matched',
      account:
        account === undefined ? '' : paymentAccount !== undefined ? 'payment' : 'payeeDefault',
      category:
        category === undefined
          ? ''
          : suggested !== undefined
            ? suggestion?.tier === 'payee_default'
              ? 'payeeDefault'
              : suggestion?.tier === 'none'
                ? 'fallback'
                : 'rule'
            : 'payeeDefault',
    },
  }
}

/** what was bought, or who sold it: the note the entry keeps once the form is confirmed */
const noteOf = (draft: Draft): string => {
  const lines = draft.items.slice(0, 6).join(', ')

  return lines === '' ? draft.merchant : lines.slice(0, 300)
}

/** The amount is only applied when the document is already in the instance's currency: a foreign
 * total needs a rate the form has no field for, so it is left for the person to price. */
export function draftPrefill(
  draft: Draft | undefined,
  context: { currency: string; units: number },
): DraftPrefill {
  if (draft === undefined) {
    return {}
  }

  const sameCurrency = draft.currency === '' || draft.currency === context.currency

  return {
    ...(draft.totalMinor !== '' && sameCurrency
      ? { amount: formatMoney(draft.totalMinor.replace(/^-/, ''), context.units).toDecimal() }
      : {}),
    ...(dayOf(draft.occurredOn) === '' ? {} : { occurredOn: dayOf(draft.occurredOn) }),
    ...(noteOf(draft) === '' ? {} : { note: noteOf(draft) }),
  }
}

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
): { label: string; value: string }[] {
  if (draft === undefined) {
    return []
  }

  const total =
    draft.totalMinor === ''
      ? ''
      : formatMoney(draft.totalMinor, unitsOf(draft.currency)).toDisplay(draft.currency)
  const foreign = draft.currency !== '' && draft.currency !== currency

  return [
    { label: t('capture.read.merchant'), value: draft.merchant },
    { label: t('capture.read.day'), value: draft.occurredOn },
    {
      label: t('capture.read.total'),
      value: foreign ? t('capture.read.totalForeign', { total, currency }) : total,
    },
    { label: t('capture.read.paidWith'), value: draft.paymentMethod },
    { label: t('capture.read.reference'), value: draft.reference },
  ].filter((row) => row.value !== '')
}

/** The categories and accounts a draft may pick from, and the income account its kind implies. */
export function draftChoices(accounts: readonly Account[]) {
  return {
    categoryOptions: accounts
      .filter((account) => isCategoryKind(account.kind) && !account.archived)
      .map((account) => ({ label: account.name, value: account.ref })),
    accountOptions: accounts
      .filter((account) => isMoneyKind(account.kind) && !account.archived)
      .map((account) => ({ label: `${account.name} (${account.kind})`, value: account.ref })),
    incomeRef: accounts.find((account) => account.kind === 'income')?.ref,
  }
}

/**
 * The form's own starting value: the figures the rail read, and the raw line a dictated capture
 * carried as the note. Category, payee and account start unselected and the resolver refuses the
 * form until they are answered, so a wrong guess never reaches the ledger unnoticed.
 */
export function draftDefaults({
  read,
  rawText,
  refs = emptyDraftRefs,
}: {
  read: DraftPrefill
  rawText: string | undefined
  refs?: DraftRefs | undefined
}): EntryFormValues {
  const base = emptyEntryForm()

  return {
    ...base,
    ...(read.occurredOn === undefined ? {} : { occurredOn: read.occurredOn }),
    note: read.note ?? rawText ?? '',
    payeeRef: refs.payeeRef,
    accountRef: refs.accountRef,
    lines: [{ categoryRef: refs.categoryRef, amount: read.amount ?? '' }],
  }
}
