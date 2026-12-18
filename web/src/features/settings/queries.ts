import { useMutation, useQuery } from '@tanstack/react-query'

import { queryClient } from '@/shared/api/query'
import { bootstrapKey } from '@/shared/api/bootstrap'
import type { SnapToJSON, SnapToJSONPatch } from '@/shared/api/types'
import { clearSnapToJSON, fetchSettings, fetchSnapToJSON, patchSnapToJSON } from './api'

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: fetchSettings })
}

export function useSnapToJSON() {
  return useQuery({ queryKey: ['snaptojson'], queryFn: fetchSnapToJSON })
}

async function invalidateCaptureReading(saved: SnapToJSON) {
  queryClient.setQueryData(['snaptojson'], saved)
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['settings'] }),
    queryClient.invalidateQueries({ queryKey: ['meta'] }),
    queryClient.invalidateQueries({ queryKey: bootstrapKey }),
  ])
}

export function useSaveSnapToJSON() {
  return useMutation({
    mutationFn: (body: SnapToJSONPatch) => patchSnapToJSON(body),
    onSuccess: invalidateCaptureReading,
  })
}

export function useClearSnapToJSON() {
  return useMutation({
    mutationFn: () => clearSnapToJSON(),
    onSuccess: invalidateCaptureReading,
  })
}
