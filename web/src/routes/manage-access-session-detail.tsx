import { Link, useParams } from '@tanstack/react-router'
import { ArrowLeft, MonitorSmartphone } from 'lucide-react'

import { Button, buttonStyles } from '@/components/primitives/button'
import { Fact, Facts } from '@/components/primitives/facts'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { useRevokeSession, useSessions } from '@/hooks/queries/use-sessions'
import { cn } from '@/lib/cn'
import { deeplink } from '@/lib/deeplink'
import { CredentialJournal, sessionDetailPage, sessionRow } from '@/modules'

/**
 * One device. The credential is an HttpOnly cookie this page cannot read, so everything here is the
 * server's answer about the session row: what it calls itself, when it last moved, and the journal
 * filtered to it — every change written from that browser, which is the only way to answer "did the
 * phone I lost write anything".
 */
export function AccessSessionDetailPage() {
  const { ref } = useParams({ from: '/manage/access/session/$ref' })
  const sessions = useSessions()
  const revoke = useRevokeSession()

  const session = (sessions.data ?? []).find((held) => held.ref === ref)
  const row = session === undefined ? undefined : sessionRow(session)

  return (
    <div className="space-y-6">
      <PageHeader
        {...sessionDetailPage(row?.device ?? 'A device')}
        action={
          <Link
            {...deeplink.accessSessions()}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
            Every device
          </Link>
        }
      />

      {session === undefined ? (
        <Panel>
          <Text as="p" tone="muted" className="p-5 sm:p-6">
            {sessions.isPending
              ? 'Reading the sessions.'
              : 'No device has that ref. A session is never deleted, so this one was never signed in.'}
          </Text>
        </Panel>
      ) : (
        <>
          <Panel>
            <section className="space-y-4 p-5 sm:p-6">
              <span className="flex items-center gap-2">
                <MonitorSmartphone
                  className="text-text-faint size-4"
                  aria-hidden="true"
                  strokeWidth={1.75}
                />
                <Text as="p" tone="section">
                  The device
                </Text>
              </span>

              <Facts divided>
                <Fact label="Calls itself" value={row?.device} layout="inline" />
                <Fact label="User agent" value={session.user_agent} layout="inline" mono copy />
                <Fact label="Opened" value={row?.opened} layout="inline" />
                <Fact label="Last used" value={row?.lastUsed} layout="inline" />
                <Fact label="Expires" value={row?.expires} layout="inline" />
                <Fact
                  label="State"
                  value={row?.isRevoked === true ? 'signed out' : 'signed in'}
                  layout="inline"
                />
              </Facts>

              {row?.isRevoked === true ? null : (
                <Button
                  tone="danger"
                  size="sm"
                  loading={revoke.isPending}
                  onClick={() => {
                    revoke.mutate(ref)
                  }}
                >
                  Sign this device out
                </Button>
              )}

              {revoke.error === null ? null : (
                <Text as="p" tone="caption" className="text-danger" role="alert">
                  {revoke.error.message}
                </Text>
              )}
            </section>
          </Panel>

          <div className="space-y-3">
            <Text as="p" tone="section">
              What it wrote
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              Every state change is journaled with the credential that made it. Reading is not: a
              session is stamped as used, not journaled, so browsing the register leaves this empty.
            </Text>
            <CredentialJournal actorRef={ref} empty="Nothing was written from this device yet." />
          </div>
        </>
      )}
    </div>
  )
}
