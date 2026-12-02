/** An ISO 4217 code as a person types it: three letters, no digits, no dashes. */
export const currencyCode = /^[A-Z]{3}$/

export const passwordMin = 8
export const passwordMax = 200

/** Which of the four classes a password is still missing. */
export type PasswordGap = 'lower' | 'upper' | 'digit' | 'symbol'

/**
 * What is wrong with a password, as a decision rather than as a sentence: the wizard that shows it
 * is the one that knows the reader's language, and a string built here would be in whichever
 * language this file happened to be written in.
 *
 * The API enforces the same four classes, so a form that applies this never sees `422 weak_password`.
 */
export type PasswordProblem =
  | { kind: 'tooShort' }
  | { kind: 'tooLong' }
  | { kind: 'gaps'; gaps: readonly PasswordGap[] }

const classes: { gap: PasswordGap; ok: RegExp }[] = [
  { gap: 'lower', ok: /[a-z]/ },
  { gap: 'upper', ok: /[A-Z]/ },
  { gap: 'digit', ok: /[0-9]/ },
  { gap: 'symbol', ok: /[^A-Za-z0-9\s]/ },
]

/** `undefined` when the password is acceptable, and the reason otherwise. */
export function passwordProblem(password: string): PasswordProblem | undefined {
  const text = password.trim()

  if (text.length < passwordMin) {
    return { kind: 'tooShort' }
  }

  if (text.length > passwordMax) {
    return { kind: 'tooLong' }
  }

  const gaps = classes.filter((entry) => !entry.ok.test(text)).map((entry) => entry.gap)

  return gaps.length === 0 ? undefined : { kind: 'gaps', gaps }
}

export type Step = 'you' | 'money' | 'start' | 'review'

/** The four decisions, in the order they have to be answered. The label lives in the catalog. */
export const steps: readonly { id: Step }[] = [
  { id: 'you' },
  { id: 'money' },
  { id: 'start' },
  { id: 'review' },
]

/** The kinds an opening account may be: a card is not a category, it is money owed. */
export const openingKinds = [{ value: 'asset' }, { value: 'liability' }] as const

export type OpeningKind = (typeof openingKinds)[number]['value']
