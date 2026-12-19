import { CheckCircle2, ChevronDown, KeyRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useApiError } from '@/shared/hooks/use-api-error'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/primitives/button'
import { Clipboard } from '@/shared/ui/primitives/clipboard'
import { Field } from '@/shared/ui/primitives/field'
import { Panel } from '@/shared/ui/primitives/panel'
import { PasswordInput } from '@/shared/ui/primitives/password-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'

import { useSaveGoogleClient } from '../../google-queries'
import type { GoogleStatus } from '../../google-api'

export function GoogleClientPanel({ status }: { status: GoogleStatus | undefined }) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const save = useSaveGoogleClient()
  const configured = status?.client_configured === true
  const [editing, setEditing] = useState(false)
  const [details, setDetails] = useState(false)
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const origin = window.location.origin
  const redirects = [
    { label: t('google.client.redirectSignin'), value: `${origin}/api/auth/google/callback` },
    {
      label: t('google.client.redirectMailbox'),
      value: `${origin}/api/connections/google/callback`,
    },
  ]
  const showSetup = !configured || editing
  const showDetails = showSetup || details

  return (
    <Panel>
      <section className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="border-border bg-surface-sunken text-text-muted flex size-10 shrink-0 items-center justify-center rounded-xl border">
              <KeyRound className="size-4.5" aria-hidden="true" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 space-y-1">
              <Text as="h2" tone="title" className="text-lg">
                {t('google.client.title')}
              </Text>
              <Text as="p" tone="caption" className="max-w-2xl">
                {t('google.client.body')}
              </Text>
            </div>
          </div>
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6875rem] font-medium',
              configured
                ? 'border-success/40 bg-success/10 text-success'
                : 'border-border text-text-muted',
            )}
          >
            {configured ? (
              <CheckCircle2 className="size-3.5" aria-hidden="true" strokeWidth={2} />
            ) : (
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
            )}
            {configured ? t('google.client.configured') : t('google.client.notConfigured')}
          </span>
        </div>

        {configured && !editing ? (
          <Button
            tone="quiet"
            size="sm"
            trailingIcon={ChevronDown}
            aria-expanded={showDetails}
            className={showDetails ? '[&>svg]:rotate-180' : '[&>svg]:transition-transform'}
            onClick={() => setDetails((current) => !current)}
          >
            {showDetails ? t('google.client.hideDetails') : t('google.client.details')}
          </Button>
        ) : null}

        {showDetails ? (
          <div className="border-border space-y-5 border-t pt-5">
            {!editing ? (
              <p className="text-text-muted flex gap-2.5 text-sm">
                <span
                  className="border-border text-text-muted flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[0.6875rem]"
                  aria-hidden="true"
                >
                  1
                </span>
                <span className="space-y-1">
                  <span className="block">{t('google.client.stepCreate')}</span>
                  <span className="text-text-faint block text-xs leading-relaxed">
                    {t('google.client.testUsersHint')}
                  </span>
                </span>
              </p>
            ) : null}

            <div className="flex gap-2.5">
              {!editing ? (
                <span className="border-border text-text-muted flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[0.6875rem]">
                  2
                </span>
              ) : null}
              <div className="min-w-0 flex-1 space-y-2">
                <Text as="p" tone="body">
                  {t('google.client.redirectsHint')}
                </Text>
                <div className="grid gap-3 sm:grid-cols-2">
                  {redirects.map((row) => (
                    <div key={row.label} className="space-y-1">
                      <Text as="p" tone="caption" className="text-text-faint">
                        {row.label}
                      </Text>
                      <div className="border-border bg-surface-sunken flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                        <Text as="span" tone="code" className="min-w-0 break-all text-[0.6875rem]">
                          {row.value}
                        </Text>
                        <Clipboard compact value={row.value} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {showSetup ? (
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault()
                  save.mutate(
                    { client_id: clientId, client_secret: clientSecret },
                    {
                      onSuccess: () => {
                        setClientId('')
                        setClientSecret('')
                        setEditing(false)
                        setDetails(false)
                      },
                    },
                  )
                }}
              >
                <div className="flex items-start gap-2.5">
                  {!editing ? (
                    <span className="border-border text-text-muted flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[0.6875rem]">
                      3
                    </span>
                  ) : null}
                  <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
                    <Field label={t('google.client.clientId')}>
                      <TextInput
                        name="google-client-id"
                        autoComplete="off"
                        value={clientId}
                        onChange={(event) => setClientId(event.target.value)}
                      />
                    </Field>
                    <Field label={t('google.client.clientSecret')}>
                      <PasswordInput
                        name="google-client-secret"
                        autoComplete="off"
                        value={clientSecret}
                        onChange={(event) => setClientSecret(event.target.value)}
                      />
                    </Field>
                  </div>
                </div>
                <Text as="p" tone="caption" className="text-text-faint sm:pl-8.5">
                  {t('google.client.secretHint')}
                </Text>
                {save.error === null ? null : (
                  <Text as="p" tone="caption" className="text-danger" role="alert">
                    {apiError(save.error)}
                  </Text>
                )}
                <div className="flex flex-wrap items-center gap-2 sm:pl-8.5">
                  <Button
                    type="submit"
                    size="sm"
                    loading={save.isPending}
                    disabled={clientId.trim() === '' || clientSecret.trim() === ''}
                  >
                    {t('google.client.save')}
                  </Button>
                  {editing ? (
                    <Button
                      tone="quiet"
                      size="sm"
                      onClick={() => {
                        setEditing(false)
                        setClientId('')
                        setClientSecret('')
                      }}
                    >
                      {t('google.client.cancel')}
                    </Button>
                  ) : null}
                </div>
              </form>
            ) : (
              <div className="sm:pl-8.5">
                <Button tone="quiet" size="sm" onClick={() => setEditing(true)}>
                  {t('google.client.replace')}
                </Button>
              </div>
            )}
          </div>
        ) : null}
      </section>
    </Panel>
  )
}
