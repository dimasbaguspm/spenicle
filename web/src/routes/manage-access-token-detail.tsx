import { useTranslation } from 'react-i18next'
import { Link, useParams } from '@tanstack/react-router'
import { ArrowLeft, KeyRound } from 'lucide-react'

import { Button, buttonStyles } from '@/components/primitives/button'
import { Fact, Facts } from '@/components/primitives/facts'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { useRevokeToken, useTokenList } from '@/hooks/queries/use-tokens'
import { cn } from '@/lib/cn'
import { deeplink } from '@/lib/deeplink'
import { CredentialJournal, useTokenDetailCopy, tokenRow } from '@/modules'

/**
 * One token: the scopes it holds, when it was minted, when it last opened anything, and the journal
 * filtered to it. A token is never deleted, so this page outlives its revoke — the point of keeping
 * the row is that the trail still answers "which script wrote this".
 */
export function AccessTokenDetailPage() {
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
            Every token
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
                  What it is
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
                    (token.scopes ?? []).length === 0 ? 'none' : (token.scopes ?? []).join(', ')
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
                  value={row?.isRevoked === true ? 'revoked' : 'live'}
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
                  Revoke this token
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
              Every state change is journaled with the credential that made it. Reading is not:
              usage stamps are not journaled, so a token that only ever fetched the register leaves
              this empty.
            </Text>
            <CredentialJournal actorRef={ref} empty={t('access.tokenDetail.empty')} />
          </div>
        </>
      )}
    </div>
  )
}
