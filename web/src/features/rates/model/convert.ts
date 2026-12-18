/** Exact decimal arithmetic for display: rate strings never become floats. */

function parseDecimal(value: string): { numerator: bigint; scale: bigint } | undefined {
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(value.trim())

  if (match === null) {
    return undefined
  }

  const sign = match[1] === '-' ? -1n : 1n
  const whole = match[2] ?? '0'
  const fraction = match[3] ?? ''
  const numerator = BigInt(whole + fraction) * sign

  return { numerator, scale: 10n ** BigInt(fraction.length) }
}

function roundHalfAway(numerator: bigint, denominator: bigint): bigint {
  const negative = numerator < 0n
  const magnitude = negative ? -numerator : numerator
  const rounded = (magnitude * 2n + denominator) / (denominator * 2n)

  return negative ? -rounded : rounded
}

function decimalString(scaled: bigint, digits: number, trim = true): string {
  const negative = scaled < 0n
  const magnitude = negative ? -scaled : scaled
  const unit = 10n ** BigInt(digits)
  const whole = magnitude / unit
  const fraction = String(magnitude % unit).padStart(digits, '0')
  const trimmed = trim ? fraction.replace(/0+$/, '') : fraction
  const sign = negative ? '-' : ''

  return trimmed === '' ? `${sign}${whole}` : `${sign}${whole}.${trimmed}`
}

/** Convert an amount in base minor units to quote minor units at an exact decimal rate. */
export function convertMinor(
  amountMinor: bigint,
  baseUnits: number,
  rate: string,
  quoteUnits: number,
): bigint | undefined {
  const parsed = parseDecimal(rate)

  if (parsed === undefined) {
    return undefined
  }

  const numerator = amountMinor * 10n ** BigInt(quoteUnits) * parsed.numerator
  const denominator = 10n ** BigInt(baseUnits) * parsed.scale

  if (denominator <= 0n) {
    return undefined
  }

  return roundHalfAway(numerator, denominator)
}

/** The reciprocal of a rate (1 quote in base units), to six decimals. */
export function invertRate(rate: string): string | undefined {
  const parsed = parseDecimal(rate)

  if (parsed === undefined || parsed.numerator === 0n) {
    return undefined
  }

  const digits = 6
  const scaled = roundHalfAway(parsed.scale * 10n ** BigInt(digits), parsed.numerator)

  return decimalString(scaled, digits)
}

/** Compare two decimal rate strings without converting them to floats. */
export function compareRates(left: string, right: string): number {
  const a = parseDecimal(left)
  const b = parseDecimal(right)

  if (a === undefined || b === undefined) {
    return left.localeCompare(right)
  }

  const scale = a.scale > b.scale ? a.scale : b.scale
  const leftScaled = a.numerator * (scale / a.scale)
  const rightScaled = b.numerator * (scale / b.scale)

  if (leftScaled === rightScaled) {
    return 0
  }

  return leftScaled < rightScaled ? -1 : 1
}

/** Trim the long tail of a cross rate for a readable inline label. */
export function displayRate(rate: string): string {
  const parsed = parseDecimal(rate)

  if (parsed === undefined) {
    return rate
  }

  const fraction = rate.trim().split('.')[1] ?? ''

  if (fraction.length <= 8) {
    return decimalString(parsed.numerator, fraction.length)
  }

  return decimalString(roundHalfAway(parsed.numerator * 10n ** 8n, parsed.scale), 8)
}
