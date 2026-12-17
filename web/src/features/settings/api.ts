import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { Settings } from '../../shared/api/types'

export async function fetchSettings(): Promise<Settings> {
  return unwrap<Settings>(api.GET('/api/settings'))
}
