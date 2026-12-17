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
