/**
 * One opening balance being typed. The amount stays a string until it is submitted: an amount is
 * minor units at the currency's own scale, and a number would lose the scale on the way.
 */
export type OpeningDraft = {
  key: number
  name: string
  kind: 'asset' | 'liability'
  amount: string
}

export const emptyOpening = (key: number): OpeningDraft => ({
  key,
  name: '',
  kind: 'asset',
  amount: '',
})

/** The drafts a person actually named: an untouched row is not an account. */
export function namedOpenings(drafts: readonly OpeningDraft[]): readonly OpeningDraft[] {
  return drafts.filter((draft) => draft.name.trim() !== '')
}

export function rename(
  drafts: readonly OpeningDraft[],
  key: number,
  name: string,
): readonly OpeningDraft[] {
  return drafts.map((draft) => (draft.key === key ? { ...draft, name } : draft))
}

export function rekind(
  drafts: readonly OpeningDraft[],
  key: number,
  kind: OpeningDraft['kind'],
): readonly OpeningDraft[] {
  return drafts.map((draft) => (draft.key === key ? { ...draft, kind } : draft))
}

export function reamount(
  drafts: readonly OpeningDraft[],
  key: number,
  amount: string,
): readonly OpeningDraft[] {
  return drafts.map((draft) => (draft.key === key ? { ...draft, amount } : draft))
}

export function removeOpening(
  drafts: readonly OpeningDraft[],
  key: number,
): readonly OpeningDraft[] {
  return drafts.filter((draft) => draft.key !== key)
}
