import { ExternalLink } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Clipboard } from '@/shared/ui/primitives/clipboard'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { Field } from '@/shared/ui/primitives/field'
import { PasswordInput } from '@/shared/ui/primitives/password-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { cn } from '@/shared/lib/cn'

export function ConnectDialog({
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
