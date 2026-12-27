import { useMutation, useQuery } from '@tanstack/react-query'

import { queryClient } from '@/shared/api/query'
import { bootstrapKey } from '@/shared/api/bootstrap'
import {
  applyAssistantProposal,
  configureAssistant,
  createAssistantConversation,
  fetchAssistantStatus,
  getAssistantConversation,
  listAssistantConversations,
  rejectAssistantProposal,
  sendAssistantMessage,
  type AssistantConversation,
} from './api'

export function useAssistantStatus() {
  return useQuery({ queryKey: ['assistant', 'status'], queryFn: fetchAssistantStatus })
}

export function useAssistantConversations() {
  return useQuery({
    queryKey: ['assistant', 'conversations'],
    queryFn: listAssistantConversations,
  })
}

export function useAssistantConversation(ref: string) {
  return useQuery({
    queryKey: ['assistant', 'conversation', ref],
    queryFn: () => getAssistantConversation(ref),
    enabled: ref !== '',
  })
}

export function useConfigureAssistant() {
  return useMutation({
    mutationFn: (provider: string) => configureAssistant(provider),
    onSuccess: async (status) => {
      queryClient.setQueryData(['assistant', 'status'], status)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['meta'] }),
        queryClient.invalidateQueries({ queryKey: ['settings'] }),
        queryClient.invalidateQueries({ queryKey: bootstrapKey }),
      ])
    },
  })
}

export function useCreateAssistantConversation() {
  return useMutation({
    mutationFn: createAssistantConversation,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['assistant', 'conversations'] })
    },
  })
}

type SendVars = { ref: string; text: string; importRef?: string }

export function useSendAssistantMessage() {
  return useMutation({
    mutationFn: ({ ref, text, importRef }: SendVars) =>
      sendAssistantMessage(ref, {
        text,
        ...(importRef === undefined ? {} : { import_ref: importRef }),
      }),
    onSuccess: async (conversation: AssistantConversation) => {
      queryClient.setQueryData(['assistant', 'conversation', conversation.ref], conversation)
      await queryClient.invalidateQueries({ queryKey: ['assistant', 'conversations'] })
    },
  })
}

export function useApplyAssistantProposal() {
  return useMutation({
    mutationFn: applyAssistantProposal,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['assistant'] }),
        queryClient.invalidateQueries({ queryKey: ['imports'] }),
        queryClient.invalidateQueries({ queryKey: ['entries'] }),
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
      ])
    },
  })
}

export function useRejectAssistantProposal() {
  return useMutation({
    mutationFn: rejectAssistantProposal,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['assistant'] })
    },
  })
}
