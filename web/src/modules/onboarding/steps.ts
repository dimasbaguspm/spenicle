/** An ISO 4217 code as a person types it: three letters, no digits, no dashes. */
export const currencyCode = /^[A-Z]{3}$/

export const passwordMin = 12

export type Step = 'you' | 'money' | 'start' | 'review'

export const steps: readonly { id: Step; label: string }[] = [
  { id: 'you', label: 'You' },
  { id: 'money', label: 'The ledger' },
  { id: 'start', label: 'Starting point' },
  { id: 'review', label: 'Open it' },
]

/** The kinds an opening account may be: a card is not a category, it is money owed. */
export const openingKinds: { label: string; value: string }[] = [
  { label: 'Asset — cash, bank', value: 'asset' },
  { label: 'Liability — card, loan', value: 'liability' },
]
