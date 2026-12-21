import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import { apiError } from '../../shared/api/error'
import { apiFetch } from '../../shared/api/fetch'
import type {
  ImportBatch,
  ImportDetail,
  ImportEvent,
  ImportReview,
  ImportRowPatch,
  Paged,
  Paths,
} from '../../shared/api/types'

type ImportsPage = Paths['/api/imports']['get']['responses'][200]['content']['application/json']
type EventsPage =
  Paths['/api/imports/{ref}/events']['get']['responses'][200]['content']['application/json']

export type ImportFilters = NonNullable<Paths['/api/imports']['get']['parameters']['query']>
export type ImportEventFilters = NonNullable<
  Paths['/api/imports/{ref}/events']['get']['parameters']['query']
>

export type ImportList = Paged<ImportsPage, 'imports', ImportBatch>
export type ImportEventList = Paged<EventsPage, 'events', ImportEvent>

export async function listImports(filters: ImportFilters = {}): Promise<ImportList> {
  return unwrap<ImportList>(api.GET('/api/imports', { params: { query: filters } }))
}

export async function getImport(ref: string): Promise<ImportDetail> {
  return unwrap<ImportDetail>(
    api.GET('/api/imports/{ref}', {
      params: { path: { ref } },
    }),
  )
}

export async function listImportEvents(
  ref: string,
  filters: ImportEventFilters = {},
): Promise<ImportEventList> {
  return unwrap<ImportEventList>(
    api.GET('/api/imports/{ref}/events', {
      params: { path: { ref }, query: filters },
    }),
  )
}

export async function reviewImport(ref: string, body: ImportReview): Promise<ImportDetail> {
  return unwrap<ImportDetail>(
    api.PATCH('/api/imports/{ref}', {
      params: { path: { ref } },
      body,
    }),
  )
}

export async function patchImportRow(
  ref: string,
  index: number,
  body: ImportRowPatch,
): Promise<ImportDetail> {
  return unwrap<ImportDetail>(
    api.PATCH('/api/imports/{ref}/rows/{index}', {
      params: { path: { ref, index } },
      body,
    }),
  )
}

/** What a client hands the importer: one CSV, the account it moves through, and its own key. */
export type ImportUpload = {
  file: File
  idempotencyKey: string
  accountRef?: string | undefined
}

/**
 * The second multipart route in the app, so `fetch` again: the typed client sends JSON, and a
 * statement is a file. The envelope is shared, so the error reads the same as everywhere else.
 */
export async function createImport(input: ImportUpload): Promise<ImportDetail> {
  const body = new FormData()
  body.set('file', input.file)
  body.set('idempotency_key', input.idempotencyKey)

  if (input.accountRef !== undefined) {
    body.set('account_ref', input.accountRef)
  }

  const response = await apiFetch('/api/imports', {
    method: 'POST',
    body,
  })
  const payload: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw apiError(response.status, payload)
  }

  return payload as ImportDetail
}
