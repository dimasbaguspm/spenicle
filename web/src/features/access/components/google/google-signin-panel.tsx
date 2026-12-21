import { CheckCircle2, ExternalLink, Link2, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useApiError } from '@/shared/hooks/use-api-error'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { Button } from '@/shared/ui/primitives/button'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

import { useStartGoogleLink, useUnlinkGoogleSignIn } from '../../google-queries'
import type { GoogleStatus } from '../../google-api'

export function GoogleSignInPanel({ status }: { status: GoogleStatus | undefined }) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const link = useStartGoogleLink()
  const unlink = useUnlinkGoogleSignIn()
  const configured = status?.client?.configured === true
  const linked = status?.signin?.linked === true

  return (
    <Panel className="h-full">
      <section className="flex h-full flex-col gap-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="border-border bg-surface-sunken text-text-muted flex size-10 shrink-0 items-center justify-center rounded-xl border">
              <Link2 className="size-4.5" aria-hidden="true" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 space-y-1">
              <Text as="h2" tone="title" className="text-lg">
                {t('google.signin.title')}
              </Text>
              <Text as="p" tone="caption">
                {t('google.signin.body')}
              </Text>
            </div>
          </div>
          <span
            className={
              linked
                ? 'text-success inline-flex shrink-0 items-center gap-1 text-[0.6875rem] font-medium'
                : 'text-text-faint inline-flex shrink-0 items-center gap-1 text-[0.6875rem] font-medium'
            }
          >
            <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
            {linked ? t('google.signin.connected') : t('google.signin.notLinked')}
          </span>
        </div>

        {linked ? (
          <>
            <div className="border-border bg-surface-sunken/50 space-y-1 rounded-lg border p-3.5">
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="text-success mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                  strokeWidth={1.75}
                />
                <div className="min-w-0">
                  <Text as="p" tone="body" className="font-medium break-all">
                    {status?.signin?.email ?? t('google.signin.accountFallback')}
                  </Text>
                  {status?.signin?.linked_at === undefined ? null : (
                    <Text as="p" tone="caption" className="text-text-faint mt-0.5">
                      {t('google.signin.linkedOn', {
                        date: formatDate(status.signin.linked_at, DateFormat.Timestamp),
                      })}
                    </Text>
                  )}
                </div>
              </div>
              <Text as="p" tone="caption" className="text-text-muted pt-1 pl-6.5">
                {t('google.signin.linkedNote')}
              </Text>
            </div>
            {link.error === null && unlink.error === null ? null : (
              <Text as="p" tone="caption" className="text-danger" role="alert">
                {link.error === null ? apiError(unlink.error) : apiError(link.error)}
              </Text>
            )}
            <div className="border-border mt-auto flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <Text as="p" tone="caption" className="text-text-faint">
                {t('google.signin.linkedFootnote')}
              </Text>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  tone="quiet"
                  size="sm"
                  leadingIcon={RefreshCw}
                  loading={link.isPending}
                  disabled={!configured || unlink.isPending}
                  onClick={() => {
                    link.mutate(undefined, {
                      onSuccess: (answer) => {
                        window.location.assign(answer.authorize_url)
                      },
                    })
                  }}
                >
                  {t('google.signin.change')}
                </Button>
                <Button
                  tone="quiet"
                  size="sm"
                  loading={unlink.isPending}
                  disabled={link.isPending}
                  onClick={() => unlink.mutate()}
                >
                  {t('google.signin.unlink')}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="border-border bg-surface-sunken/40 flex-1 space-y-2 rounded-lg border border-dashed p-4">
              <Text as="p" tone="body" className="font-medium">
                {t('google.signin.notLinked')}
              </Text>
              <Text as="p" tone="caption" className="text-text-muted">
                {configured ? t('google.signin.notLinkedNote') : t('google.common.needsClient')}
              </Text>
              {link.error === null ? null : (
                <Text as="p" tone="caption" className="text-danger" role="alert">
                  {apiError(link.error)}
                </Text>
              )}
            </div>
            <div className="border-border mt-auto flex justify-end border-t pt-4">
              <Button
                size="sm"
                leadingIcon={ExternalLink}
                loading={link.isPending}
                disabled={!configured}
                onClick={() => {
                  link.mutate(undefined, {
                    onSuccess: (answer) => {
                      window.location.assign(answer.authorize_url)
                    },
                  })
                }}
              >
                {t('google.signin.connect')}
              </Button>
            </div>
          </>
        )}
      </section>
    </Panel>
  )
}
