import type { Minor } from '@/shared/lib/money'

/**
 * The per-occurrence figure of a total: exact integer division, half away from zero. It is the same
 * arithmetic the API runs, so what the form shows under the field is what the worker will queue.
 */
export function splitMinor(total: Minor, occurrences: number): Minor {
  if (occurrences < 2) {
    return total
  }

  const count = BigInt(occurrences)
  const quotient = BigInt(total) / count
  const remainder = BigInt(total) % count

  return (remainder * 2n >= count ? quotient + 1n : quotient).toString()
}

/** The last occurrence carries the remainder, so the occurrences add up to the total exactly. */
export function lastMinor(total: Minor, occurrences: number): Minor {
  if (occurrences < 2) {
    return total
  }

  const rest = BigInt(splitMinor(total, occurrences)) * BigInt(occurrences - 1)

  return (BigInt(total) - rest).toString()
}
