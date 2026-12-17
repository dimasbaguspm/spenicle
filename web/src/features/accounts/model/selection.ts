import type { Entry } from '@/shared/api/types'

/**
 * The rows a statement may tick, which the caller has already narrowed: a reversal pair counts on
 * neither side, and that is the entry's rule, not the account's.
 */
export function allTicked(entries: readonly Entry[], selected: ReadonlySet<string>): boolean {
  return entries.length > 0 && entries.every((entry) => selected.has(entry.ref))
}

/** Tick, untick, or every row at once: the one mutation the selection has. */
export function toggleTicked(
  selected: ReadonlySet<string>,
  refs: readonly string[],
): ReadonlySet<string> {
  const next = new Set(selected)

  for (const ref of refs) {
    if (next.has(ref)) {
      next.delete(ref)
    } else {
      next.add(ref)
    }
  }

  return next
}

/**
 * How much the reconciled balance moves if the selection is reconciled (or unreconciled): one
 * account's own posting per row, and only for the rows whose state actually changes.
 */
export function reconcileShift(
  entries: readonly Entry[],
  selected: ReadonlySet<string>,
  accountRef: string,
  target: boolean,
): bigint {
  let total = 0n

  for (const entry of entries) {
    if (!selected.has(entry.ref) || (entry.reconciled_at !== undefined) === target) {
      continue
    }

    const posting = (entry.postings ?? []).find((row) => row.account_ref === accountRef)
    const amount = BigInt(posting?.base_amount_minor ?? '0')
    total += target ? amount : -amount
  }

  return total
}
