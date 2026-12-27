import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import { apiError } from '../../shared/api/error'
import type {
  Entry,
  EntryCreate,
  EntryFilters,
  EntryPatch,
  Paged,
  Paths,
} from '../../shared/api/types'

type EntriesPage = Paths['/api/entries']['get']['responses'][200]['content']['application/json']
type NoteSuggestPage =
  Paths['/api/notes/suggestions']['get']['responses'][200]['content']['application/json']

export type { EntryFilters }

export type EntryList = Paged<EntriesPage, 'entries', Entry>

export type NoteSuggestion = {
  note: string
  uses: number
  last_on: string
}

export async function listEntries(filters: EntryFilters = {}): Promise<EntryList> {
  return unwrap<EntryList>(api.GET('/api/entries', { params: { query: filters } }))
}

/** Notes already written in live entries; an empty query lists the notes used most. */
export async function suggestNotes(query: string): Promise<NoteSuggestion[]> {
  const answer = await unwrap<NoteSuggestPage>(
    api.GET('/api/notes/suggestions', {
      params: { query: query === '' ? {} : { q: query } },
    }),
  )

  return (answer.notes ?? [])
    .filter((row) => row.note !== undefined && row.note !== '')
    .map((row) => ({
      note: row.note ?? '',
      uses: row.uses ?? 0,
      last_on: row.last_on ?? '',
    }))
}

export async function getEntry(ref: string): Promise<Entry> {
  return unwrap<Entry>(
    api.GET('/api/entries/{ref}', {
      params: { path: { ref } },
    }),
  )
}

export async function patchEntry(ref: string, body: EntryPatch): Promise<Entry> {
  return unwrap<Entry>(
    api.PATCH('/api/entries/{ref}', {
      params: { path: { ref } },
      body,
    }),
  )
}

export async function createEntry(body: EntryCreate): Promise<Entry> {
  return unwrap<Entry>(api.POST('/api/entries', { body }))
}

/** One call for the whole batch: the API writes one journal row per entry whose state moved. */
export async function reconcileEntries(refs: readonly string[], reconciled: boolean) {
  const { data, error, response } = await api.POST('/api/entries/reconcile', {
    body: { refs: [...refs], reconciled },
  })

  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data
}

/** Move the category legs of a batch of live entries to one category. */
export async function reclassifyEntries(refs: readonly string[], categoryRef: string) {
  const { data, error, response } = await api.POST('/api/entries/reclassify', {
    body: { refs: [...refs], category_ref: categoryRef },
  })

  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data
}
