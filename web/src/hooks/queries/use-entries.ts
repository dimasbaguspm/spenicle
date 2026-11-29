import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'

import {
  createEntry,
  getEntry,
  listEntries,
  patchEntry,
  reconcileEntries,
  type EntryFilters,
} from '@/api/entries'
import { queryClient } from '@/api/query'
import type { EntryCreate, EntryPatch } from '@/api/types'

export function useEntries(filters: EntryFilters = {}) {
  return useQuery({ queryKey: ['entries', filters], queryFn: () => listEntries(filters) })
}

/** The register, a page at a time: a cursor is what the API answers, so it is what we keep. */
export function useEntryPages(filters: EntryFilters) {
  return useInfiniteQuery({
    queryKey: ['entries', 'pages', filters],
    queryFn: ({ pageParam }) =>
      listEntries(pageParam === undefined ? filters : { ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.next_cursor,
  })
}

type PatchEntryVars = {
  ref: string
  body: EntryPatch
}

/** A note is the one field a register can fix in place: amount, day and postings are a reversal. */
export function usePatchEntry() {
  return useMutation({
    mutationFn: ({ ref, body }: PatchEntryVars) => patchEntry(ref, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['entries'] })
      // a patch is journaled: the row's own timeline has to read the new line
      await queryClient.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

/** One entry by ref; an empty ref is not a lookup, so a caller may always hold one. */
export function useEntry(ref: string) {
  return useQuery({
    queryKey: ['entries', ref],
    queryFn: () => getEntry(ref),
    enabled: ref !== '',
  })
}

export function useCreateEntry() {
  return useMutation({
    mutationFn: (body: EntryCreate) => createEntry(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['entries'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
  })
}

/** A batch reconcile: one request, then the lists and the journal are read again. */
export function useReconcileEntries() {
  return useMutation({
    mutationFn: ({ refs, reconciled }: { refs: readonly string[]; reconciled: boolean }) =>
      reconcileEntries(refs, reconciled),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['entries'] })
      await queryClient.invalidateQueries({ queryKey: ['audit'] })
      // reconciled_minor is derived from the ticks: the account list and the shell's meta follow
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
  })
}
