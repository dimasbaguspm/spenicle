import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'

import type { TokenIssued } from '@/api/types'
import { Button } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { useCreateToken, useRevokeToken, useTokenList } from '@/hooks/queries/use-tokens'
import { TokenList } from '@/modules'

/** Stable crumbs: a new array on every render would re-render the trail for nothing. */
const crumbs = [{ label: 'Settings', to: '/settings' }, { label: 'API tokens' }] as const

/**
 * A token is a named, scoped credential, and its plaintext exists exactly once. Minting is a
 * root-only call, and on this screen the session cookie is already that credential.
 */
export function TokensPage() {
  const [name, setName] = useState('')
  const [scopes, setScopes] = useState('admin')
  const [issued, setIssued] = useState<TokenIssued>()

  const tokens = useTokenList()
  const revoke = useRevokeToken()
  const create = useCreateToken()

  const rows = tokens.data?.tokens ?? []

  const mint = useMutation({
    mutationFn: () =>
      create.mutateAsync({
        name,
        scopes: scopes
          .split(',')
          .map((scope) => scope.trim())
          .filter((scope) => scope !== ''),
      }),
    onSuccess: (token) => {
      setIssued(token)
      setName('')
    },
  })

  return (
    <div className="space-y-6">
      <PageHeader
        items={crumbs}
        title="Credentials for scripts"
        subtitle="Named, scoped and revocable: a token never reaches the root routes."
      />

      <Panel className="divide-border divide-y">
        <section className="space-y-3 p-5 sm:p-6">
          <Text as="p" tone="section">
            Issued
          </Text>
          {rows.length === 0 ? (
            <Text as="p" tone="muted">
              {tokens.isPending
                ? 'Loading'
                : tokens.error === null
                  ? 'No token yet. Mint one below and hand it to a script instead of the password.'
                  : tokens.error.message}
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
            Mint one
          </Text>

          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault()
              mint.mutate()
            }}
          >
            <Field label="Name" error={mint.error?.message}>
              <TextInput
                name="token-name"
                placeholder="script, cron, phone"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                }}
              />
            </Field>
            <Field label="Scopes">
              <TextInput
                name="token-scopes"
                value={scopes}
                onChange={(event) => {
                  setScopes(event.target.value)
                }}
              />
            </Field>
            <div>
              <Button type="submit" tone="quiet" loading={mint.isPending} disabled={name === ''}>
                Mint token
              </Button>
            </div>
          </form>

          {issued?.token === undefined ? null : (
            <div className="border-border space-y-1 rounded-md border p-4">
              <Text as="p" tone="section">
                Copy it now
              </Text>
              <Text as="p" tone="code" className="break-all">
                {issued.token}
              </Text>
              <Text as="p" tone="caption">
                The plaintext exists once. Only its digest and the preview above are stored.
              </Text>
            </div>
          )}
        </section>
      </Panel>
    </div>
  )
}
