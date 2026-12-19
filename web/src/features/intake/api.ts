import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type {
  Connection,
  IntakeConfig,
  IntakeResult,
  MailMessage,
  MailMessageDetail,
  Paged,
  Paths,
} from '../../shared/api/types'

type GoogleStatus = Paths['/api/google']['get']['responses'][200]['content']['application/json']

function toConnection(mailbox: GoogleStatus['mailbox']): Connection {
  if (mailbox === undefined) {
    return { provider: 'google', status: 'disconnected' }
  }

  return {
    provider: mailbox.provider ?? 'google',
    status: mailbox.status ?? 'disconnected',
    ...(mailbox.account === undefined ? {} : { account: mailbox.account }),
    ...(mailbox.scopes === undefined ? {} : { scopes: mailbox.scopes }),
    ...(mailbox.access_expires_at === undefined
      ? {}
      : { access_expires_at: mailbox.access_expires_at }),
    ...(mailbox.last_refreshed_at === undefined
      ? {}
      : { last_refreshed_at: mailbox.last_refreshed_at }),
    ...(mailbox.revoked_at === undefined ? {} : { revoked_at: mailbox.revoked_at }),
  }
}

/** Root-only: the session cookie is the credential, so there is nothing to pass. */
export async function getConnection(): Promise<Connection> {
  const status = await unwrap<GoogleStatus>(api.GET('/api/google'))

  return toConnection(status.mailbox)
}

export async function revokeConnection(): Promise<Connection> {
  const status = await unwrap<GoogleStatus>(api.POST('/api/google/mailbox/revoke'))

  return toConnection(status.mailbox)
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
