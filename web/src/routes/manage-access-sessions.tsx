import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { useRevokeSession, useSessions } from '@/hooks/queries/use-sessions'
import { SessionList, sessionsPage } from '@/modules'

/**
 * Where this instance is signed in. The credential is an HttpOnly cookie this browser cannot read,
 * so the list is the server's answer: one row per device, revoked ones kept as evidence.
 */
export function AccessSessionsPage() {
  const sessions = useSessions()
  const revoke = useRevokeSession()

  const rows = sessions.data ?? []

  return (
    <div className="space-y-6">
      <PageHeader {...sessionsPage} />

      <Panel>
        {rows.length === 0 ? (
          <Text as="p" tone="muted" className="p-5 sm:p-6">
            {sessions.isPending ? 'Reading the sessions.' : 'No device is signed in.'}
          </Text>
        ) : (
          <SessionList
            sessions={rows}
            pending={revoke.isPending}
            onRevoke={(ref) => {
              revoke.mutate(ref)
            }}
          />
        )}
      </Panel>

      {sessions.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {sessions.error.message}
        </Text>
      )}
      {revoke.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {revoke.error.message}
        </Text>
      )}
    </div>
  )
}
