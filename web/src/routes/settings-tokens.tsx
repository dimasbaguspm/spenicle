import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { TokenIssued } from '@/api/types'
import { Button } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { useApiError } from '@/hooks/use-api-error'
import { useCreateToken, useRevokeToken, useTokenList } from '@/hooks/queries/use-tokens'
import { TokenList, useSettingsTokensCopy } from '@/modules'

/**
 * A token is a named, scoped credential, and its plaintext exists exactly once. Minting is a
 * root-only call, and on this screen the session cookie is already that credential.
 */
export function TokensPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useSettingsTokensCopy()
  const [name, setName] = useState('')
  const [scopes, setScopes] = useState('admin')
  const [issued, setIssued] = useState<TokenIssued>()

  const tokens = useTokenList()
  const revoke = useRevokeToken()
  const create = useCreateToken()

  const rows = tokens.data?.tokens ?? []

  const mint = () => {
    create.mutate(
      {
        name,
        scopes: scopes
          .split(',')
          .map((scope) => scope.trim())
          .filter((scope) => scope !== ''),
      },
      {
        onSuccess: (token) => {
          setIssued(token)
          setName('')
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel className="divide-border divide-y">
        <section className="space-y-3 p-5 sm:p-6">
          <Text as="p" tone="section">
            {t('settings.tokens.issued')}
          </Text>
          {rows.length === 0 ? (
            <Text as="p" tone="muted">
              {tokens.isPending
                ? t('settings.tokens.loading')
                : tokens.error === null
                  ? t('settings.tokens.empty')
                  : apiError(tokens.error)}
            </Text>
          ) : (
            <TokenList
              tokens={rows}
              revoking={revoke.isPending}
              onRevoke={(ref) => {
                revoke.mutate(ref)
              }}
            />
          )}
        </section>

        <section className="space-y-4 p-5 sm:p-6">
          <Text as="p" tone="section">
            {t('credential.mintOne')}
          </Text>

          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault()
              mint()
            }}
          >
            <Field
              label={t('settings.tokens.name')}
              error={create.error === null ? undefined : apiError(create.error)}
            >
              <TextInput
                name="token-name"
                placeholder="script, cron, phone"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                }}
              />
            </Field>
            <Field label={t('settings.tokens.scopes')}>
              <TextInput
                name="token-scopes"
                value={scopes}
                onChange={(event) => {
                  setScopes(event.target.value)
                }}
              />
            </Field>
            <div>
              <Button type="submit" tone="quiet" loading={create.isPending} disabled={name === ''}>
                {t('credential.mintToken')}
              </Button>
            </div>
          </form>

          {issued?.token === undefined ? null : (
            <div className="border-border space-y-1 rounded-md border p-4">
              <Text as="p" tone="section">
                {t('credential.copyNow')}
              </Text>
              <Text as="p" tone="code" className="break-all">
                {issued.token}
              </Text>
              <Text as="p" tone="caption">
                {t('credential.plaintextOnce')}
              </Text>
            </div>
          )}
        </section>
      </Panel>
    </div>
  )
}
