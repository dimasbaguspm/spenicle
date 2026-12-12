import { useMutation, useQuery } from '@tanstack/react-query'

import {
  getConnection,
  revokeConnection,
  startConnection,
  type ConnectionStartRequest,
} from '@/api/connections'
import {
  captureMessage,
  getIntakeConfig,
  getMessage,
  listMessages,
  patchIntakeConfig,
  refreshMessage,
  runIntake,
  type IntakeConfigPatch,
  type MessageFilters,
} from '@/api/intake'
import { queryClient } from '@/api/query'

/** Root-only every one of them: the session cookie is what opens the mailbox settings. */
export function useConnection() {
  return useQuery({
    queryKey: ['connections'],
    queryFn: () => getConnection(),
  })
}

export function useStartConnection() {
  return useMutation({
    mutationFn: (body: ConnectionStartRequest) => startConnection(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['connections'] })
    },
  })
}

export function useRevokeConnection() {
  return useMutation({
    mutationFn: (ref: string) => revokeConnection(ref),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['connections'] })
    },
  })
}

export function useIntakeConfig() {
  return useQuery({
    queryKey: ['intake', 'config'],
    queryFn: () => getIntakeConfig(),
  })
}

export function usePatchIntakeConfig() {
  return useMutation({
    mutationFn: (body: IntakeConfigPatch) => patchIntakeConfig(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['intake'] })
    },
  })
}

export function useRunIntake() {
  return useMutation({
    mutationFn: () => runIntake(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['intake'] })
      await queryClient.invalidateQueries({ queryKey: ['captures'] })
    },
  })
}

export function useMessages(filters: MessageFilters = {}) {
  return useQuery({
    queryKey: ['intake', 'messages', filters],
    queryFn: () => listMessages(filters),
  })
}

export function useMessage(ref: string | null) {
  return useQuery({
    queryKey: ['intake', 'message', ref],
    queryFn: () => getMessage(ref ?? ''),
    enabled: ref !== null,
  })
}

export function useRefreshMessage() {
  return useMutation({
    mutationFn: (ref: string) => refreshMessage(ref),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['intake', 'messages'] })
      await queryClient.invalidateQueries({ queryKey: ['intake', 'message'] })
      await queryClient.invalidateQueries({ queryKey: ['captures'] })
    },
  })
}

export function useCaptureMessage() {
  return useMutation({
    mutationFn: (ref: string) => captureMessage(ref),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['intake'] })
      await queryClient.invalidateQueries({ queryKey: ['captures'] })
    },
  })
}
