import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { Paged, Payee, PayeeCreate, PayeePatch, Paths } from '../../shared/api/types'

type PayeesPage = Paths['/api/payees']['get']['responses'][200]['content']['application/json']

export type PayeeFilters = NonNullable<Paths['/api/payees']['get']['parameters']['query']>

export type PayeeList = Paged<PayeesPage, 'payees', Payee>

export async function listPayees(filters: PayeeFilters = {}): Promise<PayeeList> {
  return unwrap<PayeeList>(api.GET('/api/payees', { params: { query: filters } }))
}

export async function createPayee(body: PayeeCreate): Promise<Payee> {
  return unwrap<Payee>(api.POST('/api/payees', { body: body as never }))
}

export async function patchPayee(ref: string, body: PayeePatch): Promise<Payee> {
  return unwrap<Payee>(
    api.PATCH('/api/payees/{ref}', {
      params: { path: { ref } },
      body: body as never,
    }),
  )
}

export async function mergePayees(
  fromRef: string,
  toRef: string,
  relabelEntries: boolean,
): Promise<{ moved: number; from_ref: string; to_ref: string }> {
  return unwrap(
    api.POST('/api/payees/merge', {
      body: { from_ref: fromRef, to_ref: toRef, relabel_entries: relabelEntries },
    }),
  )
}
