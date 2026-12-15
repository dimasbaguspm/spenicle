import { useTranslation } from 'react-i18next'
import { CheckCircle2, ExternalLink, Mail, ShieldAlert } from 'lucide-react'

import type { Connection } from '@/api/types'
import { Button, buttonStyles } from '@/components/primitives/button'
import { Clipboard } from '@/components/primitives/clipboard'
import { Dialog } from '@/components/primitives/dialog'
import { Field } from '@/components/primitives/field'
import { Panel } from '@/components/primitives/panel'
import { PasswordInput } from '@/components/primitives/password-input'
import { Skeleton } from '@/components/primitives/skeleton'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { DateFormat, formatDate } from '@/lib/date'
import { cn } from '@/lib/cn'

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

function ConnectDialog({
  expired,
  clientID,
  clientSecret,
  redirectURL,
  authorizeURL,
  pending,
  error,
  onClientID,
  onClientSecret,
  onStart,
}: {
  expired: boolean
  clientID: string
  clientSecret: string
  redirectURL: string
  authorizeURL: string | undefined
  pending: boolean
  error: string | undefined
  onClientID: (next: string) => void
  onClientSecret: (next: string) => void
  onStart: () => void
}) {
  const { t } = useTranslation()
  const formID = 'google-connect-form'

  return (
    <Dialog
      title={t('intake.connectTitle')}
      description={t('intake.connectBody')}
      trigger={
        <Button tone={expired ? 'quiet' : 'primary'} size="sm">
          {expired ? t('intake.reconnectGoogle') : t('intake.connectGoogle')}
        </Button>
      }
      footer={
        authorizeURL === undefined ? (
          <Button
            type="submit"
            form={formID}
            size="sm"
            loading={pending}
            disabled={clientID.trim() === '' || clientSecret.trim() === ''}
          >
            {t('intake.startAuth')}
          </Button>
        ) : undefined
      }
    >
      {authorizeURL === undefined ? (
        <form
          id={formID}
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            onStart()
          }}
        >
          <Field label={t('intake.clientId')}>
            <TextInput
              name="google-client-id"
              autoComplete="off"
              value={clientID}
              onChange={(event) => {
                onClientID(event.target.value)
              }}
            />
          </Field>

          <Field label={t('intake.clientSecret')}>
            <PasswordInput
              name="google-client-secret"
              autoComplete="off"
              value={clientSecret}
              onChange={(event) => {
                onClientSecret(event.target.value)
              }}
            />
          </Field>

          <div className="space-y-1">
            <Text as="p" tone="caption" className="text-text-muted">
              {t('intake.redirect')}
            </Text>
            <div className="border-border bg-surface-sunken flex items-center justify-between gap-3 rounded border px-3 py-2">
              <Text as="span" tone="code" className="min-w-0 break-all">
                {redirectURL}
              </Text>
              <Clipboard compact value={redirectURL} />
            </div>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('intake.redirectHint')}
            </Text>
          </div>

          {error === undefined ? null : (
            <Text as="p" tone="caption" className="text-danger" role="alert">
              {error}
            </Text>
          )}
        </form>
      ) : (
        <div className="border-border bg-surface-sunken/40 space-y-3 rounded-lg border border-dashed p-4">
          <Text as="p" tone="section">
            {t('intake.authorizeReady')}
          </Text>
          <div className="flex flex-wrap items-center gap-2">
            <a href={authorizeURL} className={cn(buttonStyles({ tone: 'primary', size: 'sm' }))}>
              {t('intake.openGoogle')}
              <ExternalLink className="size-3.5" aria-hidden="true" strokeWidth={2} />
            </a>
            <Clipboard value={authorizeURL} label={t('intake.copyLink')} />
          </div>
          <Text as="p" tone="caption" className="text-text-faint">
            {t('intake.authorizeHint')}
          </Text>
        </div>
      )}
    </Dialog>
  )
}
