import { api } from './client'
import { apiError } from './error'
import type {
  IntakeConfig,
  IntakeResult,
  MailMessage,
  MailMessageDetail,
  Paged,
  Paths,
} from './types'

type MessagesPage =
  Paths['/api/intake/messages']['get']['responses'][200]['content']['application/json']

export type MessageFilters = NonNullable<
  Paths['/api/intake/messages']['get']['parameters']['query']
>
export type MessageList = Paged<MessagesPage, 'messages', MailMessage>
export type IntakeConfigPatch =
  Paths['/api/intake']['patch']['requestBody']['content']['application/json']

/** Every route here is root-only: the session cookie is the credential. */
export async function getIntakeConfig(): Promise<IntakeConfig> {
  const { data, error, response } = await api.GET('/api/intake')
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as IntakeConfig
}

export async function patchIntakeConfig(body: IntakeConfigPatch): Promise<IntakeConfig> {
  const { data, error, response } = await api.PATCH('/api/intake', { body })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as IntakeConfig
}

export async function runIntake(): Promise<IntakeResult> {
  const { data, error, response } = await api.POST('/api/intake/run')
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as IntakeResult
}

export async function listMessages(filters: MessageFilters = {}): Promise<MessageList> {
  const { data, error, response } = await api.GET('/api/intake/messages', {
    params: { query: filters },
  })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as MessageList
}

export async function getMessage(ref: string): Promise<MailMessageDetail> {
  const { data, error, response } = await api.GET('/api/intake/messages/{ref}', {
    params: { path: { ref } },
  })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as MailMessageDetail
}

export async function refreshMessage(ref: string): Promise<MailMessageDetail> {
  const { data, error, response } = await api.POST('/api/intake/messages/{ref}/refresh', {
    params: { path: { ref } },
  })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as MailMessageDetail
}

export async function captureMessage(ref: string): Promise<MailMessageDetail> {
  const { data, error, response } = await api.POST('/api/intake/messages/{ref}/capture', {
    params: { path: { ref } },
  })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as MailMessageDetail
}
