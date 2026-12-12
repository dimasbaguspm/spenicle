import { useTranslation } from 'react-i18next'

import { Button } from '@/components/primitives/button'
import { Clipboard } from '@/components/primitives/clipboard'
import { Field } from '@/components/primitives/field'
import { Panel } from '@/components/primitives/panel'
import { PasswordInput } from '@/components/primitives/password-input'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'

/**
 * The Google half: what the grant is now, the form that starts it, or the button that revokes it.
 * A connected mailbox offers no form, because two grants on one instance is not a state the API
 * keeps.
 */
export function GoogleGrantPanel({
  summary,
  connected,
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
  /** the grant as one sentence: who it is, what it was granted, and when it last refreshed */
  summary: string
  connected: boolean
  clientID: string
  clientSecret: string
  redirectURL: string
  authorizeURL: string | undefined
  pending: { start: boolean; revoke: boolean }
  errors: { start: string | undefined; revoke: string | undefined }
  onClientID: (next: string) => void
  onClientSecret: (next: string) => void
  onStart: () => void
  onRevoke: () => void
}) {
  const { t } = useTranslation()

  return (
    <Panel>
      <section className="space-y-4 p-5 sm:p-6">
        <Text as="p" tone="section">
          {t('intake.google')}
        </Text>

        <Text as="p" tone="muted">
          {summary}
        </Text>

        {connected ? (
          <Button tone="quiet" loading={pending.revoke} onClick={onRevoke}>
            {t('intake.revoke')}
          </Button>
        ) : (
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault()
              onStart()
            }}
          >
            <Field label="Client id">
              <TextInput
                name="google-client-id"
                value={clientID}
                onChange={(event) => {
                  onClientID(event.target.value)
                }}
              />
            </Field>
            <Field label="Client secret">
              <PasswordInput
                name="google-client-secret"
                autoComplete="off"
                value={clientSecret}
                onChange={(event) => {
                  onClientSecret(event.target.value)
                }}
              />
            </Field>
            <div className="space-y-1 sm:col-span-2">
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
            <div>
              <Button
                type="submit"
                tone="quiet"
                loading={pending.start}
                disabled={clientID === '' || clientSecret === ''}
              >
                {t('credential.startAuth')}
              </Button>
            </div>
          </form>
        )}

        {authorizeURL === undefined ? null : (
          <div className="border-border space-y-1 rounded-md border p-4">
            <Text as="p" tone="section">
              {t('credential.grantInGoogle')}
            </Text>
            <Text as="p" tone="code" className="break-all">
              {authorizeURL}
            </Text>
            <Text as="p" tone="caption">
              {t('credential.callbackNote')}
            </Text>
          </div>
        )}

        {[errors.start, errors.revoke].map((message) =>
          message === undefined ? null : (
            <Text key={message} as="p" tone="caption" className="text-danger" role="alert">
              {message}
            </Text>
          ),
        )}
      </section>
    </Panel>
  )
}
