import { useMutation, useQuery } from '@tanstack/react-query'

import { queryClient } from '@/shared/api/query'
import { bootstrapKey } from '@/shared/api/bootstrap'
import type { Extraction, ExtractionPatch, SnapToJSON, SnapToJSONPatch } from '@/shared/api/types'
import {
  clearExtraction,
  clearSnapToJSON,
  fetchExtraction,
  fetchSettings,
  fetchSnapToJSON,
  patchExtraction,
  patchSnapToJSON,
} from './api'

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: fetchSettings })
}

export function useSnapToJSON() {
  return useQuery({ queryKey: ['snaptojson'], queryFn: fetchSnapToJSON })
}

async function invalidateCaptureReading(saved: SnapToJSON | Extraction) {
  if ('providers' in saved) {
    queryClient.setQueryData(['extraction'], saved)
  } else {
    queryClient.setQueryData(['snaptojson'], saved)
  }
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

export function useExtraction() {
  return useQuery({ queryKey: ['extraction'], queryFn: fetchExtraction })
}

export function useSaveExtraction() {
  return useMutation({
    mutationFn: (body: ExtractionPatch) => patchExtraction(body),
    onSuccess: invalidateCaptureReading,
  })
}

export function useClearExtraction() {
  return useMutation({
    mutationFn: (provider: string) => clearExtraction(provider),
    onSuccess: invalidateCaptureReading,
  })
}
