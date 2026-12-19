import { useMutation, useQuery } from '@tanstack/react-query'

import { queryClient } from '@/shared/api/query'
import {
  getGoogleStatus,
  revokeMailboxAuth,
  saveGoogleClient,
  startGoogleLink,
  startMailboxAuth,
  unlinkGoogleSignIn,
  type GoogleClientBody,
} from './google-api'

function refreshGoogle() {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['google'] }),
    queryClient.invalidateQueries({ queryKey: ['connections'] }),
  ])
}

export function useGoogleStatus() {
  return useQuery({ queryKey: ['google'], queryFn: () => getGoogleStatus() })
}

export function useSaveGoogleClient() {
  return useMutation({
    mutationFn: (body: GoogleClientBody) => saveGoogleClient(body),
    onSuccess: async () => {
      await refreshGoogle()
    },
  })
}

export function useStartMailboxAuth() {
  return useMutation({ mutationFn: () => startMailboxAuth() })
}

export function useRevokeMailbox() {
  return useMutation({
    mutationFn: () => revokeMailboxAuth(),
    onSuccess: async () => {
      await refreshGoogle()
      await queryClient.invalidateQueries({ queryKey: ['intake'] })
    },
  })
}

export function useStartGoogleLink() {
  return useMutation({ mutationFn: () => startGoogleLink() })
}

export function useUnlinkGoogleSignIn() {
  return useMutation({
    mutationFn: () => unlinkGoogleSignIn(),
    onSuccess: async () => {
      await refreshGoogle()
    },
  })
}
