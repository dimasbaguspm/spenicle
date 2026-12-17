import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type {
  Paged,
  Paths,
  RecurringCreate,
  RecurringPatch,
  RecurringRule,
} from '../../shared/api/types'

type RecurringBody = Paths['/api/recurring']['get']['responses'][200]['content']['application/json']

export type RecurringFilters = NonNullable<Paths['/api/recurring']['get']['parameters']['query']>
export type { RecurringCreate, RecurringPatch } from '../../shared/api/types'
export type RecurringList = Paged<RecurringBody, 'recurring', RecurringRule>

export async function listRecurring(filters: RecurringFilters = {}): Promise<RecurringList> {
  return unwrap<RecurringList>(api.GET('/api/recurring', { params: { query: filters } }))
}

export async function createRecurring(body: RecurringCreate): Promise<RecurringRule> {
  return unwrap<RecurringRule>(api.POST('/api/recurring', { body }))
}

export async function patchRecurring(ref: string, body: RecurringPatch): Promise<RecurringRule> {
  return unwrap<RecurringRule>(
    api.PATCH('/api/recurring/{ref}', {
      params: { path: { ref } },
      body,
    }),
  )
}
