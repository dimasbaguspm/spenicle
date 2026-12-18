import { useMutation, useQuery } from '@tanstack/react-query'

import { queryClient } from '@/shared/api/query'
import {
  getGoogleStatus,
  saveGoogleClient,
  startGoogleLink,
  startStoredMailboxAuth,
  unlinkGoogleSignIn,
  type GoogleClientBody,
} from './google-api'

export function useGoogleStatus() {
  return useQuery({ queryKey: ['google'], queryFn: () => getGoogleStatus() })
}

export function useSaveGoogleClient() {
  return useMutation({
    mutationFn: (body: GoogleClientBody) => saveGoogleClient(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['google'] })
      await queryClient.invalidateQueries({ queryKey: ['connections'] })
    },
  })
}

export function useStartMailboxAuth() {
  return useMutation({
    mutationFn: (redirectUrl: string) => startStoredMailboxAuth(redirectUrl),
  })
}

export function useStartGoogleLink() {
  return useMutation({ mutationFn: () => startGoogleLink() })
}

export function useUnlinkGoogleSignIn() {
  return useMutation({
    mutationFn: () => unlinkGoogleSignIn(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['google'] })
    },
  })
}
