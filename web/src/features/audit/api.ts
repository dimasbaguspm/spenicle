import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { AuditRow, Paged, Paths } from '../../shared/api/types'

type AuditPage = Paths['/api/audit']['get']['responses'][200]['content']['application/json']

export type AuditFilters = NonNullable<Paths['/api/audit']['get']['parameters']['query']>

export type AuditList = Paged<AuditPage, 'audit', AuditRow>

/** The journal's read side: who changed what, when, and the two snapshots around the change. */
export async function listAudit(filters: AuditFilters = {}): Promise<AuditList> {
  return unwrap<AuditList>(api.GET('/api/audit', { params: { query: filters } }))
}
