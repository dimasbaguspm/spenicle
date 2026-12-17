import { useMutation, useQuery } from '@tanstack/react-query'

import {
  createExport,
  downloadExport,
  getExport,
  listExportEvents,
  listExports,
  type ExportCreate,
  type ExportFilters,
} from './api'
import { queryClient } from '@/shared/api/query'
import { saveBlob } from '@/shared/lib/download'

export function useExports(filters: ExportFilters = {}) {
  return useQuery({ queryKey: ['exports', filters], queryFn: () => listExports(filters) })
}

export function useCreateExport() {
  return useMutation({
    mutationFn: (body: ExportCreate) => createExport(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['exports'] })
    },
  })
}

export function useExportEvents(ref: string) {
  return useQuery({
    queryKey: ['exports', ref, 'events'],
    queryFn: () => listExportEvents(ref),
    enabled: ref !== '',
  })
}

/** One job, by ref: the detail page reads what the list only summarises. */
export function useExport(ref: string) {
  return useQuery({
    queryKey: ['exports', ref],
    queryFn: () => getExport(ref),
    enabled: ref !== '',
  })
}

/** The download is the job's payoff: one call, and the bytes go straight to the file picker. */
export function useSaveExport() {
  return useMutation({
    mutationFn: async (job: { ref: string; format?: string | undefined }) => {
      const blob = await downloadExport(job.ref)

      saveBlob(blob, `spenicle-${job.ref}.${job.format ?? 'json'}`)
    },
    onSuccess: async (_data, job) => {
      await queryClient.invalidateQueries({ queryKey: ['exports', job.ref, 'events'] })
    },
  })
}

/** Asking the queue again is a cache decision, so a screen never names a query key itself. */
export function useRefreshExports() {
  return useMutation({
    mutationFn: async () => {
      await queryClient.invalidateQueries({ queryKey: ['exports'] })
    },
  })
}
