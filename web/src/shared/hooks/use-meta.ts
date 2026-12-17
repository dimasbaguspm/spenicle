import { useQuery } from '@tanstack/react-query'

import { fetchMeta } from '@/shared/api/meta'

/**
 * What this instance can price, as a list of currencies with their minor units.
 *
 * The read wants a credential, so the one screen a browser can reach without one — the wizard on a
 * fresh instance — asks for it only once the boot log password has bought a session.
 */
export function useMeta(enabled = true) {
  return useQuery({ queryKey: ['meta'], queryFn: () => fetchMeta(), enabled })
}
