import { queryClient } from './query'

/**
 * A cached answer is a page envelope (`{ entries: [...] }`), or pages of envelopes when the screen
 * pages, or a single row. `rewrite` walks whatever shape the query handed back and returns the same
 * object with one row changed — or the very same reference when that row is not in it, so nothing
 * redraws for nothing.
 */
function rewrite(node: unknown, ref: string, patch: Record<string, unknown>): unknown {
  if (Array.isArray(node)) {
    let changed = false
    const rows = node.map((item) => {
      const next = rewrite(item, ref, patch)
      changed = changed || next !== item

      return next
    })

    return changed ? rows : node
  }

  if (typeof node !== 'object' || node === null) {
    return node
  }

  const record = node as Record<string, unknown>

  if (record.ref === ref) {
    return { ...record, ...patch }
  }

  let changed = false
  const next: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(record)) {
    const written = rewrite(value, ref, patch)
    next[key] = written
    changed = changed || written !== value
  }

  return changed ? next : node
}

/**
 * Say the answer before the server gives it, and keep the way back. Only a field the client already
 * knows is written this way — archived, revoked, paused — because a guess at an amount or a balance
 * would be a number the ledger did not agree to. The refetch that follows is the truth arriving.
 */
export function patchRow(
  queryKey: readonly unknown[],
  ref: string,
  patch: Record<string, unknown>,
): () => void {
  const previous = queryClient.getQueriesData({ queryKey })
  queryClient.setQueriesData<unknown>({ queryKey }, (old: unknown) => rewrite(old, ref, patch))

  return () => {
    for (const [key, data] of previous) {
      queryClient.setQueryData(key, data)
    }
  }
}
