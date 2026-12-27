import { useMutation, useQuery } from '@tanstack/react-query'

import { queryClient } from '@/shared/api/query'
import { bootstrapKey } from '@/shared/api/bootstrap'
import type {
  Extraction,
  ExtractionPatch,
  Integrations,
  IntegrationsPatch,
  SnapToJSON,
  SnapToJSONPatch,
} from '@/shared/api/types'
import {
  clearExtraction,
  clearSnapToJSON,
  deleteIntegrationProvider,
  fetchExtraction,
  fetchIntegrations,
  fetchSettings,
  fetchSnapToJSON,
  patchExtraction,
  patchIntegrations,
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

async function invalidateIntegrations(saved: Integrations) {
  queryClient.setQueryData(['integrations'], saved)
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['assistant'] }),
    queryClient.invalidateQueries({ queryKey: ['extraction'] }),
    queryClient.invalidateQueries({ queryKey: ['settings'] }),
    queryClient.invalidateQueries({ queryKey: ['meta'] }),
    queryClient.invalidateQueries({ queryKey: bootstrapKey }),
  ])
}

export function useIntegrations() {
  return useQuery({ queryKey: ['integrations'], queryFn: fetchIntegrations })
}

export function usePatchIntegrations() {
  return useMutation({
    mutationFn: (body: IntegrationsPatch) => patchIntegrations(body),
    onSuccess: invalidateIntegrations,
  })
}

export function useDeleteIntegrationProvider() {
  return useMutation({
    mutationFn: (provider: string) => deleteIntegrationProvider(provider),
    onSuccess: invalidateIntegrations,
  })
}
