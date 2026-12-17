import { useTranslation } from 'react-i18next'
import { CheckCircle2, Mail, ShieldAlert } from 'lucide-react'

import type { Connection } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { Panel } from '@/shared/ui/primitives/panel'
import { Skeleton } from '@/shared/ui/primitives/skeleton'
import { Text } from '@/shared/ui/primitives/text'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { cn } from '@/shared/lib/cn'

import { ConnectDialog } from './connect-dialog'

/**
 * The mailbox's Google grant: what is connected, or one clear door to a focused connect dialog.
 * A connected mailbox offers no second form, because the API keeps one grant at a time.
 */
export function GoogleGrantPanel({
  connection,
  loading,
  clientID,
  clientSecret,
  redirectURL,
  authorizeURL,
  pending,
  errors,
  onClientID,
  onClientSecret,
  onStart,
  onRevoke,
}: {
  connection: Connection | undefined
  loading: boolean
  clientID: string
  clientSecret: string
  redirectURL: string
  authorizeURL: string | undefined
  pending: { start: boolean; revoke: boolean }
  errors: { load: string | undefined; start: string | undefined; revoke: string | undefined }
  onClientID: (next: string) => void
  onClientSecret: (next: string) => void
  onStart: () => void
  onRevoke: () => void
}) {
  const { t } = useTranslation()
  const status = connection?.status ?? ''
  const connected = status === 'active'
  const expired = status === 'reauth_required'
  const stateLabel =
    loading && connection === undefined
      ? t('intake.state.reading')
      : connected
        ? t('intake.state.connected')
        : expired
          ? t('intake.state.expired')
          : t('intake.state.disconnected')
  const stateTone = connected ? 'text-success' : expired ? 'text-warning' : 'text-text-faint'
  const scopes = connection?.scopes ?? []

  return (
    <Panel>
      <section className="space-y-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <Text as="p" tone="section">
              {t('intake.google')}
            </Text>
            <Text as="p" tone="caption" className="max-w-prose">
              {t('intake.googleBody')}
            </Text>
          </div>
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 text-[0.6875rem] font-medium',
              stateTone,
            )}
          >
            <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
            {stateLabel}
          </span>
        </div>

        {errors.load === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {errors.load}
          </Text>
        )}

        {loading && connection === undefined ? (
          <div className="space-y-2" aria-hidden="true">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-8 w-28" />
          </div>
        ) : connected && connection !== undefined ? (
          <div className="space-y-4">
            <div className="border-border bg-surface-sunken/50 space-y-3 rounded-lg border p-3.5">
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="text-success mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                  strokeWidth={1.75}
                />
                <div className="min-w-0">
                  <Text as="p" tone="caption" className="text-text-faint">
                    {t('intake.account')}
                  </Text>
                  <Text as="p" tone="body" className="font-medium break-all">
                    {connection.account ?? t('intake.connection.unnamed')}
                  </Text>
                </div>
              </div>

              {scopes.length > 0 ? (
                <div className="space-y-1.5">
                  <Text as="p" tone="caption" className="text-text-faint">
                    {t('intake.scopes')}
                  </Text>
                  <div className="flex flex-wrap gap-1.5">
                    {scopes.map((scope) => (
                      <span
                        key={scope}
                        className="border-border bg-surface text-text-muted rounded border px-1.5 py-0.5 font-mono text-[0.625rem]"
                      >
                        {scope.split('/').pop() ?? scope}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {connection.last_refreshed_at === undefined &&
              connection.access_expires_at === undefined ? null : (
                <dl className="border-border space-y-1 border-t pt-2.5 text-xs">
                  {connection.last_refreshed_at === undefined ? null : (
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <dt className="text-text-faint">{t('intake.lastRefreshed')}</dt>
                      <dd className="font-mono text-[0.6875rem]">
                        {formatDate(connection.last_refreshed_at, DateFormat.Timestamp)}
                      </dd>
                    </div>
                  )}
                  {connection.access_expires_at === undefined ? null : (
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <dt className="text-text-faint">{t('intake.accessUntil')}</dt>
                      <dd className="font-mono text-[0.6875rem]">
                        {formatDate(connection.access_expires_at, DateFormat.Timestamp)}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
            </div>

            <Button tone="quiet" size="sm" loading={pending.revoke} onClick={onRevoke}>
              {t('intake.revoke')}
            </Button>
          </div>
        ) : (
          <div className="border-border bg-surface-sunken/40 space-y-4 rounded-lg border p-4">
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  'border-border bg-surface flex size-8 shrink-0 items-center justify-center rounded-full border',
                  expired ? 'text-warning' : 'text-text-muted',
                )}
              >
                {expired ? (
                  <ShieldAlert className="size-4" aria-hidden="true" strokeWidth={1.75} />
                ) : (
                  <Mail className="size-4" aria-hidden="true" strokeWidth={1.75} />
                )}
              </span>
              <div className="min-w-0 space-y-1">
                <Text as="p" tone="body" className="font-medium">
                  {expired ? t('intake.expiredTitle') : t('intake.notConnectedTitle')}
                </Text>
                <Text as="p" tone="caption" className="text-text-muted leading-relaxed">
                  {expired ? t('intake.expired') : t('intake.notConnected')}
                </Text>
              </div>
            </div>

            <ConnectDialog
              expired={expired}
              clientID={clientID}
              clientSecret={clientSecret}
              redirectURL={redirectURL}
              authorizeURL={authorizeURL}
              pending={pending.start}
              error={errors.start}
              onClientID={onClientID}
              onClientSecret={onClientSecret}
              onStart={onStart}
            />
          </div>
        )}

        {errors.revoke === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {errors.revoke}
          </Text>
        )}
      </section>
    </Panel>
  )
}
