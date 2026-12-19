import type { Account, Entry, Payee } from '@/shared/api/types'
import {
  isAppearanceConfigured,
  resolveAppearance,
  type ResolvedAppearance,
} from '@/features/appearance'
import { isCategoryKind, isMoneyKind, type AccountIndex } from '@/shared/lib/account'

export type PayeeIndex = ReadonlyMap<string, Payee>

export type GlyphSpec = {
  value: ResolvedAppearance
  name: string
}

export function payeeIndex(payees: readonly Payee[]): PayeeIndex {
  return new Map(payees.map((payee) => [payee.ref, payee]))
}

export function accountGlyph(account: Account): GlyphSpec {
  return {
    value: resolveAppearance(account.metadata, {
      entity: 'account',
      kind: account.kind,
      seed: account.ref,
    }),
    name: account.name,
  }
}

export function payeeGlyph(payee: Payee): GlyphSpec {
  return {
    value: resolveAppearance(payee.metadata, { entity: 'payee', seed: payee.ref }),
    name: payee.name,
  }
}

function configured(entry: GlyphSpec | undefined, metadata: unknown): entry is GlyphSpec {
  return entry !== undefined && isAppearanceConfigured(metadata)
}

/**
 * The one glyph an entry row wears: a category the person styled wins, then a styled payee, then
 * a styled payment account; with nothing styled, the first category/payee/account fills its
 * default tile. Transfers have no category, so they read as their source account.
 */
export function entryGlyph(
  entry: Entry,
  accounts: AccountIndex,
  payees?: PayeeIndex,
): GlyphSpec | undefined {
  const postings = entry.postings ?? []
  const categories: Account[] = []

  for (const posting of postings) {
    const account = accounts.get(posting.account_ref)

    if (account !== undefined && isCategoryKind(account.kind)) {
      categories.push(account)
    }
  }

  const money: Account[] = []

  for (const posting of postings) {
    const account = accounts.get(posting.account_ref)

    if (account === undefined || !isMoneyKind(account.kind)) {
      continue
    }

    if (BigInt(posting.amount_minor) < 0n) {
      money.unshift(account)
    } else {
      money.push(account)
    }
  }

  const payee = entry.payee?.ref === undefined ? undefined : payees?.get(entry.payee.ref)
  const category = categories[0]
  const payment = money[0]

  const styledCategory = categories.find((account) => isAppearanceConfigured(account.metadata))

  if (styledCategory !== undefined) {
    return accountGlyph(styledCategory)
  }

  if (payee !== undefined && configured(payeeGlyph(payee), payee.metadata)) {
    return payeeGlyph(payee)
  }

  const styledMoney = money.find((account) => isAppearanceConfigured(account.metadata))

  if (styledMoney !== undefined) {
    return accountGlyph(styledMoney)
  }

  if (category !== undefined) {
    return accountGlyph(category)
  }

  if (payee !== undefined) {
    return payeeGlyph(payee)
  }

  return payment === undefined ? undefined : accountGlyph(payment)
}
