import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type {
  Connection,
  ConnectionStart,
  IntakeConfig,
  IntakeResult,
  MailMessage,
  MailMessageDetail,
  Paged,
  Paths,
} from '../../shared/api/types'

export type ConnectionStartRequest =
  Paths['/api/connections/google']['post']['requestBody']['content']['application/json']

/** Root-only: the session cookie is the credential, so there is nothing to pass. */
export async function getConnection(): Promise<Connection> {
  return unwrap<Connection>(api.GET('/api/connections'))
}

export async function startConnection(body: ConnectionStartRequest): Promise<ConnectionStart> {
  return unwrap<ConnectionStart>(api.POST('/api/connections/google', { body }))
}

export async function revokeConnection(ref: string): Promise<Connection> {
  return unwrap<Connection>(
    api.POST('/api/connections/{ref}/revoke', {
      params: { path: { ref } },
    }),
  )
}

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
  return unwrap<IntakeConfig>(api.GET('/api/intake'))
}

export async function patchIntakeConfig(body: IntakeConfigPatch): Promise<IntakeConfig> {
  return unwrap<IntakeConfig>(api.PATCH('/api/intake', { body }))
}

export async function runIntake(): Promise<IntakeResult> {
  return unwrap<IntakeResult>(api.POST('/api/intake/run'))
}

export async function listMessages(filters: MessageFilters = {}): Promise<MessageList> {
  return unwrap<MessageList>(
    api.GET('/api/intake/messages', {
      params: { query: filters },
    }),
  )
}

export async function getMessage(ref: string): Promise<MailMessageDetail> {
  return unwrap<MailMessageDetail>(
    api.GET('/api/intake/messages/{ref}', {
      params: { path: { ref } },
    }),
  )
}

export async function refreshMessage(ref: string): Promise<MailMessageDetail> {
  return unwrap<MailMessageDetail>(
    api.POST('/api/intake/messages/{ref}/refresh', {
      params: { path: { ref } },
    }),
  )
}

export async function captureMessage(ref: string): Promise<MailMessageDetail> {
  return unwrap<MailMessageDetail>(
    api.POST('/api/intake/messages/{ref}/capture', {
      params: { path: { ref } },
    }),
  )
}
