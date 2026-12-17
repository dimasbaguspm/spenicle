const total = (minor: readonly string[]): bigint =>
  minor.reduce((sum, value) => sum + BigInt(value), 0n)

/** What a row's own history adds up to before anything is drawn. */
export type EntityReport = {
  /** the window's two halves, in months: the recent one is what the verdict is about */
  half: number
  spendNow: bigint
  spendBefore: bigint
  /** how far the recent half moved against the one before, null when there was nothing to move */
  share: number | null
  empty: boolean
}

/**
 * The half-on-half verdict: a row's money out in the last half of the window against the half before
 * it. `share` is null when nothing was out beforehand, which reads as no verdict rather than "+100%".
 */
export function entityReport(
  months: readonly { month: string; spend_minor: string; income_minor: string }[],
): EntityReport {
  const half = Math.max(1, Math.floor(months.length / 2))
  const recent = months.slice(-half).map((row) => row.spend_minor)
  const earlier = months.slice(-half * 2, -half).map((row) => row.spend_minor)

  const spendNow = total(recent)
  const spendBefore = total(earlier)

  return {
    half,
    spendNow,
    spendBefore,
    share:
      spendBefore === 0n
        ? null
        : Math.round((Number(spendNow - spendBefore) * 100) / Number(spendBefore)),
    empty: months.length === 0,
  }
}
