import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'

export type AssistantProviderInfo = {
  id: string
  label: string
  model?: string
  saved: boolean
  active: boolean
}

export type AssistantStatus = {
  provider?: string
  enabled: boolean
  providers: AssistantProviderInfo[]
}

export type AssistantMessage = {
  ref: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export type AssistantImportFix = {
  row_index: number
  category_ref?: string
  status?: string
}

export type AssistantImportFixes = {
  batch_ref: string
  fixes: AssistantImportFix[]
  commit?: boolean
}

export type AssistantProposal = {
  ref: string
  kind: string
  payload: AssistantImportFixes
  status: 'pending' | 'applied' | 'rejected'
  result_ref?: string
  created_at: string
  decided_at?: string
}

export type AssistantConversationSummary = {
  ref: string
  title: string
  created_at: string
  updated_at: string
}

export type AssistantConversation = AssistantConversationSummary & {
  messages: AssistantMessage[]
  proposals: AssistantProposal[]
}

export async function fetchAssistantStatus(): Promise<AssistantStatus> {
  return unwrap<AssistantStatus>(api.GET('/api/assistant'))
}

export async function configureAssistant(provider: string): Promise<AssistantStatus> {
  return unwrap<AssistantStatus>(api.PATCH('/api/assistant', { body: { provider } }))
}

export async function listAssistantConversations(): Promise<AssistantConversationSummary[]> {
  const payload = await unwrap<{ conversations: AssistantConversationSummary[] }>(
    api.GET('/api/assistant/conversations'),
  )

  return payload.conversations
}

export async function createAssistantConversation(): Promise<AssistantConversation> {
  return unwrap<AssistantConversation>(api.POST('/api/assistant/conversations', { body: {} }))
}

export async function getAssistantConversation(ref: string): Promise<AssistantConversation> {
  return unwrap<AssistantConversation>(
    api.GET('/api/assistant/conversations/{ref}', { params: { path: { ref } } }),
  )
}

export async function sendAssistantMessage(
  ref: string,
  body: { text: string; import_ref?: string },
): Promise<AssistantConversation> {
  return unwrap<AssistantConversation>(
    api.POST('/api/assistant/conversations/{ref}/messages', {
      params: { path: { ref } },
      body,
    }),
  )
}

export async function applyAssistantProposal(ref: string): Promise<AssistantProposal> {
  return unwrap<AssistantProposal>(
    api.POST('/api/assistant/proposals/{ref}/apply', { params: { path: { ref } } }),
  )
}

export async function rejectAssistantProposal(ref: string): Promise<AssistantProposal> {
  return unwrap<AssistantProposal>(
    api.POST('/api/assistant/proposals/{ref}/reject', { params: { path: { ref } } }),
  )
}
