/**
 * The codes a claim can pick from. `GET /api/meta` knows the full list, but it sits behind a
 * credential and the claim screen holds none yet, so this is the short list a household needs.
 *
 * A code, not a label: the name of a currency in the reader's language comes from
 * `Intl.DisplayNames`, which is the one place that already knows both — 27 hand-written labels are
 * 54 strings nobody has to keep in step.
 */
export const claimCurrencies = [
  'IDR',
  'USD',
  'EUR',
  'GBP',
  'SGD',
  'MYR',
  'THB',
  'VND',
  'PHP',
  'INR',
  'JPY',
  'CNY',
  'HKD',
  'KRW',
  'AUD',
  'NZD',
  'CAD',
  'CHF',
  'SEK',
  'NOK',
  'DKK',
  'PLN',
  'TRY',
  'BRL',
  'MXN',
  'ZAR',
  'AED',
] as const

/** What this build offers when the instance's own sheet has not arrived. */
export type ClaimCurrency = (typeof claimCurrencies)[number]

/**
 * `IDR — Rupiah Indonesia`, in the language the reader chose. A code the browser has no name for is
 * shown as the code alone rather than as `undefined`: a currency chosen once is not worth a crash.
 */
export function currencyLabel(code: string, language: string): string {
  const name = currencyName(code, language)

  return name === code ? code : `${code} — ${name}`
}

/** The localized currency name alone, or the code when the browser has no name for it. */
export function currencyName(code: string, language: string): string {
  try {
    const name = new Intl.DisplayNames([language], { type: 'currency' }).of(code)

    return name === undefined || name === code ? code : name
  } catch {
    return code
  }
}
