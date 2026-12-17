import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type {
  Account,
  AccountCreate,
  AccountDetail,
  AccountPatch,
  Paged,
  Paths,
} from '../../shared/api/types'

export type AccountFilters = NonNullable<Paths['/api/accounts']['get']['parameters']['query']>

type AccountsPage = Paths['/api/accounts']['get']['responses'][200]['content']['application/json']

export type AccountList = Paged<AccountsPage, 'accounts', Account>

export async function listAccounts(filters: AccountFilters = {}): Promise<AccountList> {
  return unwrap<AccountList>(api.GET('/api/accounts', { params: { query: filters } }))
}

export async function createAccount(body: AccountCreate): Promise<AccountDetail> {
  return unwrap<AccountDetail>(api.POST('/api/accounts', { body: body as never }))
}

export async function patchAccount(ref: string, body: AccountPatch): Promise<AccountDetail> {
  return unwrap<AccountDetail>(
    api.PATCH('/api/accounts/{ref}', {
      params: { path: { ref } },
      body: body as never,
    }),
  )
}
