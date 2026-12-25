import { convertMinor } from '@/features/rates'
import { parseMoney } from '@/shared/lib/money'

type AmountLine = { amount: string }

const ratePattern = /^[0-9]+(\.[0-9]+)?$/

function positiveAmount(line: AmountLine, units: number): bigint | undefined {
  const raw = line.amount.trim()

  if (raw === '') {
    return undefined
  }

  const minor = BigInt(parseMoney(raw, units).toMinor())

  return minor > 0n ? minor : undefined
}

/** The converted total in base minor units, summing the rounded line conversions. */
export function convertedTotalMinor(
  lines: readonly AmountLine[],
  entryUnits: number,
  baseUnits: number,
  rate: string,
): string | undefined {
  if (!ratePattern.test(rate) || !/[1-9]/.test(rate)) {
    return undefined
  }

  let total = 0n

  for (const line of lines) {
    if (line.amount.trim() === '') {
      continue
    }

    const minor = positiveAmount(line, entryUnits)
    if (minor === undefined) {
      return undefined
    }

    const converted = convertMinor(minor, entryUnits, rate, baseUnits)
    if (converted === undefined) {
      return undefined
    }

    total += converted
  }

  return total > 0n ? total.toString() : undefined
}

function scaledDecimal(numerator: bigint, denominator: bigint, digits: number): string {
  const scale = 10n ** BigInt(digits)
  const rounded = (numerator * scale + denominator / 2n) / denominator
  const raw = rounded.toString().padStart(digits + 1, '0')
  const whole = raw.slice(0, -digits)
  const fraction = raw.slice(-digits).replace(/0+$/, '')

  return fraction === '' ? whole : `${whole}.${fraction}`
}

/** The rate that converts the native lines to the requested base total. */
export function rateForBaseTotal(
  lines: readonly AmountLine[],
  entryUnits: number,
  baseUnits: number,
  targetMinor: string,
): string | undefined {
  let native = 0n

  for (const line of lines) {
    if (line.amount.trim() === '') {
      continue
    }

    const minor = positiveAmount(line, entryUnits)
    if (minor === undefined) {
      return undefined
    }

    native += minor
  }

  const target = BigInt(targetMinor)
  if (native <= 0n || target <= 0n) {
    return undefined
  }

  const numerator = target * 10n ** BigInt(entryUnits)
  const denominator = native * 10n ** BigInt(baseUnits)
  let candidate = ''

  for (const digits of [6, 12, 16, 20, 24]) {
    candidate = scaledDecimal(numerator, denominator, digits)
    if (convertedTotalMinor(lines, entryUnits, baseUnits, candidate) === targetMinor) {
      return candidate
    }
  }

  return candidate
}
