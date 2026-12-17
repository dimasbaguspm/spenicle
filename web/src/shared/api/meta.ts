import { api } from './client'
import { unwrap } from './unwrap'
import type { Meta } from './types'

/** Public: the first boot reads it before any credential exists. */
export async function fetchMeta(): Promise<Meta> {
  return unwrap<Meta>(api.GET('/api/meta'))
}
