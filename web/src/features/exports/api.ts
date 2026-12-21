import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import { apiError } from '../../shared/api/error'
import { apiFetch } from '../../shared/api/fetch'
import type {
  components,
  ExportCreate,
  ExportJob,
  Fixed,
  Paged,
  Paths,
} from '../../shared/api/types'

type ExportsPage = Paths['/api/exports']['get']['responses'][200]['content']['application/json']

type ExportEventsPage =
  Paths['/api/exports/{ref}/events']['get']['responses'][200]['content']['application/json']

export type { ExportCreate }

export type ExportFilters = NonNullable<Paths['/api/exports']['get']['parameters']['query']>

export type ExportList = Paged<ExportsPage, 'exports', ExportJob>

export type ExportEvent = Fixed<components['schemas']['exportEventResponse']>

export type ExportEventList = Paged<ExportEventsPage, 'events', ExportEvent>

export async function listExports(filters: ExportFilters = {}): Promise<ExportList> {
  return unwrap<ExportList>(api.GET('/api/exports', { params: { query: filters } }))
}

export async function createExport(body: ExportCreate): Promise<ExportJob> {
  return unwrap<ExportJob>(api.POST('/api/exports', { body }))
}

export async function getExport(ref: string): Promise<ExportJob> {
  return unwrap<ExportJob>(
    api.GET('/api/exports/{ref}', {
      params: { path: { ref } },
    }),
  )
}

export async function listExportEvents(ref: string): Promise<ExportEventList> {
  return unwrap<ExportEventList>(
    api.GET('/api/exports/{ref}/events', {
      params: { path: { ref } },
    }),
  )
}

/** The bytes are a route, and that route wants a header: the file is fetched, not linked. */
export async function downloadExport(ref: string): Promise<Blob> {
  const response = await apiFetch(`/api/exports/${ref}/download`, {})

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    throw apiError(response.status, payload)
  }

  return response.blob()
}
