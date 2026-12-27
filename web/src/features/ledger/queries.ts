import { keepPreviousData, useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import {
  createEntry,
  getEntry,
  listEntries,
  patchEntry,
  reclassifyEntries,
  reconcileEntries,
  suggestNotes,
  type EntryFilters,
} from './api'
import { queryClient } from '@/shared/api/query'
import type { EntryCreate, EntryPatch } from '@/shared/api/types'
import { reportStatus } from '@/shared/lib/status'

export function useEntries(filters: EntryFilters = {}, enabled = true) {
  return useQuery({ queryKey: ['entries', filters], queryFn: () => listEntries(filters), enabled })
}

/** Past notes that contain the typed words; the previous list stays until the next one lands. */
export function useNoteSuggestions(query: string) {
  return useQuery({
    queryKey: ['notes', 'suggest', query],
    queryFn: () => suggestNotes(query),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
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
      await queryClient.invalidateQueries({ queryKey: ['notes'] })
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
  const { t } = useTranslation()

  return useMutation({
    mutationFn: (body: EntryCreate) => createEntry(body),
    onSuccess: async (entry) => {
      // the one write a person makes in a hurry gets a way back: a reversal is what the ledger
      // already means by undo, so the line offers the same act the detail screen does
      reportStatus({
        tone: 'done',
        message: t('entry.posted'),
        action: {
          label: t('common.undo'),
          onSelect: () => {
            void (async () => {
              await patchEntry(entry.ref, { reverse: true })
              await queryClient.invalidateQueries({ queryKey: ['entries'] })
              await queryClient.invalidateQueries({ queryKey: ['accounts'] })
            })()
          },
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['entries'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
      await queryClient.invalidateQueries({ queryKey: ['notes'] })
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

/** A batch category change: postings moved, so every derived balance and report is read again. */
export function useReclassifyEntries() {
  return useMutation({
    mutationFn: ({ refs, categoryRef }: { refs: readonly string[]; categoryRef: string }) =>
      reclassifyEntries(refs, categoryRef),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['entries'] })
      await queryClient.invalidateQueries({ queryKey: ['audit'] })
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
      await queryClient.invalidateQueries({ queryKey: ['analytics'] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
