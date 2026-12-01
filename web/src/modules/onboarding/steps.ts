/** An ISO 4217 code as a person types it: three letters, no digits, no dashes. */
export const currencyCode = /^[A-Z]{3}$/

export const passwordMin = 8

/**
 * The password rule, in the words the person typing it reads: eight characters at least, and all
 * four of a lower case letter, an upper case letter, a digit and a symbol. The API enforces the
 * same four, so a form that applies this never sees `422 weak_password`.
 */
export function passwordProblem(password: string): string | undefined {
  const text = password.trim()

  if (text.length < passwordMin) {
    return `At least ${String(passwordMin)} characters.`
  }

  if (text.length > 200) {
    return 'At most 200 characters.'
  }

  const wants = [
    { ok: /[a-z]/.test(text), says: 'a lower case letter' },
    { ok: /[A-Z]/.test(text), says: 'an upper case letter' },
    { ok: /[0-9]/.test(text), says: 'a digit' },
    { ok: /[^A-Za-z0-9\s]/.test(text), says: 'a symbol' },
  ]
  const missing = wants.filter((want) => !want.ok).map((want) => want.says)

  if (missing.length > 0) {
    return `Add ${missing.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`
  }

  return undefined
}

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
