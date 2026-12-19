import { ExternalLink, Mail, ShieldAlert } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { deeplink } from '@/shared/lib/deeplink'
import { Button } from '@/shared/ui/primitives/button'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

import { useRevokeMailbox, useStartMailboxAuth } from '../../google-queries'
import type { GoogleStatus } from '../../google-api'

type GoogleMailbox = NonNullable<GoogleStatus['mailbox']>

export function GoogleMailboxPanel({ status }: { status: GoogleStatus | undefined }) {
  const { t } = useTranslation()
  const optionalError = useOptionalApiError()
  const mailbox = status?.mailbox
  const start = useStartMailboxAuth()
  const revoke = useRevokeMailbox()
  const configured = status?.client?.configured === true
  const active = mailbox?.status === 'active'
  const expired = mailbox?.status === 'reauth_required'
  const connect = () => {
    start.mutate(undefined, {
      onSuccess: (answer) => {
        window.location.assign(answer.authorize_url ?? '')
      },
    })
  }

  return (
    <Panel className="h-full">
      <section className="flex h-full flex-col gap-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="border-border bg-surface-sunken text-text-muted flex size-10 shrink-0 items-center justify-center rounded-xl border">
              <Mail className="size-4.5" aria-hidden="true" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 space-y-1">
              <Text as="h2" tone="title" className="text-lg">
                {t('google.mailbox.title')}
              </Text>
              <Text as="p" tone="caption">
                {t('google.mailbox.body')}
              </Text>
            </div>
          </div>
          <span
            className={
              active
                ? 'text-success inline-flex shrink-0 items-center gap-1 text-[0.6875rem] font-medium'
                : expired
                  ? 'text-warning inline-flex shrink-0 items-center gap-1 text-[0.6875rem] font-medium'
                  : 'text-text-faint inline-flex shrink-0 items-center gap-1 text-[0.6875rem] font-medium'
            }
          >
            <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
            {active
              ? t('google.signin.connected')
              : expired
                ? t('google.mailbox.expired')
                : t('google.mailbox.disconnected')}
          </span>
        </div>

        {active && mailbox !== undefined ? (
          <>
            <div className="border-border bg-surface-sunken/50 space-y-3 rounded-lg border p-3.5">
              <div className="flex items-start gap-2.5">
                <Mail className="text-success mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <Text as="p" tone="body" className="font-medium break-all">
                    {mailbox.account ?? t('google.signin.accountFallback')}
                  </Text>
                  <Text as="p" tone="caption" className="text-text-faint mt-0.5">
                    {t('google.mailbox.readOnly')}
                  </Text>
                </div>
              </div>
              <ConnectionFacts mailbox={mailbox} />
            </div>
            {revoke.error === null && start.error === null ? null : (
              <Text as="p" tone="caption" className="text-danger" role="alert">
                {optionalError(revoke.error ?? start.error)}
              </Text>
            )}
            <div className="border-border mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-4">
              <Link
                {...deeplink.mail()}
                className="text-text-muted hover:text-text inline-flex items-center gap-1.5 text-xs underline-offset-4 hover:underline"
              >
                {t('google.mailbox.open')}
              </Link>
              <div className="flex flex-wrap gap-2">
                <Button tone="quiet" size="sm" loading={start.isPending} onClick={connect}>
                  {t('google.mailbox.reconnect')}
                </Button>
                <Button
                  tone="quiet"
                  size="sm"
                  loading={revoke.isPending}
                  onClick={() => revoke.mutate()}
                >
                  {t('google.mailbox.disconnect')}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="border-border bg-surface-sunken/40 flex-1 space-y-2 rounded-lg border border-dashed p-4">
              <div className="flex items-start gap-2.5">
                {expired ? (
                  <ShieldAlert className="text-warning mt-0.5 size-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Mail className="text-text-muted mt-0.5 size-4 shrink-0" aria-hidden="true" />
                )}
                <div className="space-y-1">
                  <Text as="p" tone="body" className="font-medium">
                    {expired ? t('google.mailbox.expiredTitle') : t('google.mailbox.notConnected')}
                  </Text>
                  <Text as="p" tone="caption" className="text-text-muted">
                    {!configured
                      ? t('google.common.needsClient')
                      : expired
                        ? t('google.mailbox.expiredNote')
                        : t('google.mailbox.disconnectedNote')}
                  </Text>
                </div>
              </div>
              {start.error === null ? null : (
                <Text as="p" tone="caption" className="text-danger" role="alert">
                  {optionalError(start.error)}
                </Text>
              )}
            </div>
            <div className="border-border mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-4">
              <Link
                {...deeplink.mail()}
                className="text-text-muted hover:text-text text-xs underline-offset-4 hover:underline"
              >
                {t('google.mailbox.open')}
              </Link>
              <Button
                size="sm"
                leadingIcon={ExternalLink}
                loading={start.isPending}
                disabled={!configured}
                onClick={connect}
              >
                {expired ? t('google.mailbox.reconnect') : t('google.mailbox.connect')}
              </Button>
            </div>
          </>
        )}
      </section>
    </Panel>
  )
}

function ConnectionFacts({ mailbox }: { mailbox: GoogleMailbox }) {
  const { t } = useTranslation()
  const last = mailbox.last_refreshed_at

  if (last === undefined) {
    return null
  }

  return (
    <div className="border-border flex flex-wrap justify-between gap-2 border-t pt-2.5 text-xs">
      <span className="text-text-faint">{t('google.mailbox.lastRefreshed')}</span>
      <span className="font-mono text-[0.6875rem]">{formatDate(last, DateFormat.Timestamp)}</span>
    </div>
  )
}
