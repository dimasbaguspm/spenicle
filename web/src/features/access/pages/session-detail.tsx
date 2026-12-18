import { useTranslation } from 'react-i18next'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { Link, useParams } from '@tanstack/react-router'
import { ArrowLeft, MonitorSmartphone } from 'lucide-react'

import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Fact, Facts } from '@/shared/ui/primitives/facts'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { useRevokeSession, useSessions } from '../queries'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'
import { CredentialJournal } from '@/features/audit'
import { useSessionDetailCopy } from '../copy'
import { sessionRow } from '../model/session/row'

/**
 * One device. The credential is an HttpOnly cookie this page cannot read, so everything here is the
 * server's answer about the session row: what it calls itself, when it last moved, and the journal
 * filtered to it — every change written from that browser, which is the only way to answer "did the
 * phone I lost write anything".
 */
export function AccessSessionDetailPage() {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const { ref } = useParams({ from: '/manage/access/session/$ref' })
  const sessions = useSessions()
  const revoke = useRevokeSession()

  const session = (sessions.data ?? []).find((held) => held.ref === ref)
  const row = session === undefined ? undefined : sessionRow(session, t)
  const copy = useSessionDetailCopy(row?.device ?? t('access.sessions'))

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            {...deeplink.accessSessions()}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('credential.everyDevice')}
          </Link>
        }
      />

      {session === undefined ? (
        <Panel>
          <Text as="p" tone="muted" className="p-5 sm:p-6">
            {sessions.isPending
              ? t('access.sessionDetail.reading')
              : t('access.sessionDetail.missing')}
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
                  {t('credential.device')}
                </Text>
              </span>

              <Facts divided>
                <Fact
                  label={t('access.sessionDetail.device')}
                  value={row?.device}
                  layout="inline"
                />
                <Fact
                  label={t('access.sessionDetail.userAgent')}
                  value={session.user_agent}
                  layout="inline"
                  mono
                  copy
                />
                <Fact
                  label={t('access.sessionDetail.opened')}
                  value={row?.opened}
                  layout="inline"
                />
                <Fact
                  label={t('access.sessionDetail.lastUsed')}
                  value={row?.lastUsed}
                  layout="inline"
                />
                <Fact
                  label={t('access.sessionDetail.expires')}
                  value={row?.expires}
                  layout="inline"
                />
                <Fact
                  label={t('access.sessionDetail.state')}
                  value={t(
                    row?.isRevoked === true
                      ? 'access.sessionsPage.signedOut'
                      : 'access.sessionsPage.signedIn',
                  )}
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
                  {t('credential.signDeviceOut')}
                </Button>
              )}

              {revoke.error === null ? null : (
                <Text as="p" tone="caption" className="text-danger" role="alert">
                  {optionalError(revoke.error)}
                </Text>
              )}
            </section>
          </Panel>

          <div className="space-y-3">
            <Text as="p" tone="section">
              {t('credential.whatItWrote')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('credential.journalNote')}
            </Text>
            <CredentialJournal
              actorRef={ref}
              empty={t('access.sessionDetail.empty')}
              reading={t('access.tokenDetail.journalReading')}
              renderError={optionalError}
            />
          </div>
        </>
      )}
    </div>
  )
}
