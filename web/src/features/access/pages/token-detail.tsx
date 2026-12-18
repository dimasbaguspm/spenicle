import { useTranslation } from 'react-i18next'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { Link, useParams } from '@tanstack/react-router'
import { ArrowLeft, KeyRound } from 'lucide-react'

import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Fact, Facts } from '@/shared/ui/primitives/facts'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { useRevokeToken, useTokenList } from '../queries'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'
import { CredentialJournal } from '@/features/audit'
import { useTokenDetailCopy } from '../copy'
import { tokenRow } from '../model/token/row'
import { tokenScopeLabel } from '../model/token/scope'

/**
 * One token: the scopes it holds, when it was minted, when it last opened anything, and the journal
 * filtered to it. A token is never deleted, so this page outlives its revoke — the point of keeping
 * the row is that the trail still answers "which script wrote this".
 */
export function AccessTokenDetailPage() {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const { ref } = useParams({ from: '/manage/access/token/$ref' })
  const tokens = useTokenList()
  const revoke = useRevokeToken()

  const token = (tokens.data?.tokens ?? []).find((held) => held.ref === ref)
  const row = token === undefined ? undefined : tokenRow(token)
  const copy = useTokenDetailCopy(row?.name ?? t('access.tokens'))

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            {...deeplink.accessTokens()}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('credential.everyToken')}
          </Link>
        }
      />

      {token === undefined ? (
        <Panel>
          <Text as="p" tone="muted" className="p-5 sm:p-6">
            {tokens.isPending ? t('access.tokenDetail.reading') : t('access.tokenDetail.missing')}
          </Text>
        </Panel>
      ) : (
        <>
          <Panel>
            <section className="space-y-4 p-5 sm:p-6">
              <span className="flex items-center gap-2">
                <KeyRound
                  className="text-text-faint size-4"
                  aria-hidden="true"
                  strokeWidth={1.75}
                />
                <Text as="p" tone="section">
                  {t('credential.whatItIs')}
                </Text>
              </span>

              <Facts divided>
                <Fact
                  label={t('access.tokenDetail.preview')}
                  value={row?.preview}
                  layout="inline"
                  mono
                  copy
                />
                <Fact
                  label={t('access.tokenDetail.scopes')}
                  value={
                    (token.scopes ?? []).length === 0
                      ? t('access.tokenDetail.scopeNone')
                      : (token.scopes ?? []).map((scope) => tokenScopeLabel(scope, t)).join(', ')
                  }
                  layout="inline"
                  mono
                />
                <Fact label={t('access.tokenDetail.minted')} value={row?.issued} layout="inline" />
                <Fact
                  label={t('access.tokenDetail.expires')}
                  value={row?.expires}
                  layout="inline"
                />
                <Fact
                  label={t('access.tokenDetail.lastUsed')}
                  value={row?.lastUsed}
                  layout="inline"
                />
                <Fact
                  label={t('access.tokenDetail.state')}
                  value={t(
                    row?.isRevoked === true
                      ? 'access.tokensPage.revoked'
                      : 'access.tokensPage.active',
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
                  {t('credential.revokeToken')}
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
              empty={t('access.tokenDetail.empty')}
              reading={t('access.tokenDetail.journalReading')}
              renderError={optionalError}
            />
          </div>
        </>
      )}
    </div>
  )
}
