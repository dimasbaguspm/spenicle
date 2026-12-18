import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/unwrap'
import type { Paths } from '@/shared/api/types'

export type DatabasesAnswer =
  Paths['/api/databases']['get']['responses'][200]['content']['application/json']
export type CreateDatabaseBody =
  Paths['/api/databases']['post']['requestBody']['content']['application/json']
export type SwitchDatabaseBody =
  Paths['/api/databases/switch']['post']['requestBody']['content']['application/json']

export async function fetchDatabases(): Promise<DatabasesAnswer> {
  return unwrap<DatabasesAnswer>(api.GET('/api/databases'))
}

export async function createDatabase(body: CreateDatabaseBody): Promise<DatabasesAnswer> {
  return unwrap<DatabasesAnswer>(api.POST('/api/databases', { body }))
}

export async function switchDatabase(body: SwitchDatabaseBody): Promise<DatabasesAnswer> {
  return unwrap<DatabasesAnswer>(api.POST('/api/databases/switch', { body }))
}
