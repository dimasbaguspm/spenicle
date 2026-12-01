import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'

import { buttonStyles } from '@/components/primitives/button'
import { EmptyState, SearchGlyph } from '@/components/primitives/empty'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { useRevokeToken, useTokenList } from '@/hooks/queries/use-tokens'
import { cn } from '@/lib/cn'
import { deeplink } from '@/lib/deeplink'
import { TokenList, tokensPage } from '@/modules'

/**
 * The tokens an agent may hold. Minting moved to a page of its own: choosing scopes is the
 * decision, and a form beside the list made it look like a side field.
 */
export function AccessTokensPage() {
  const tokens = useTokenList()
  const revoke = useRevokeToken()

  const rows = tokens.data?.tokens ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        {...tokensPage}
        action={
          <Link
            {...deeplink.newToken()}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            Mint a token
          </Link>
        }
      />

      {tokens.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {tokens.error.message}
        </Text>
      )}

      <Panel>
        {rows.length === 0 ? (
          <EmptyState
            glyph={<SearchGlyph />}
            title={tokens.isPending ? 'Reading the tokens' : 'No token yet'}
            action={
              <Link
                {...deeplink.newToken()}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
                Mint a token
              </Link>
            }
          >
            A token is how a script writes to this ledger without holding the password. Give it the
            narrowest scopes that do the job.
          </EmptyState>
        ) : (
          <TokenList
            tokens={rows}
            revoking={revoke.isPending}
            onRevoke={(ref) => {
              revoke.mutate(ref)
            }}
          />
        )}
      </Panel>

      {revoke.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {revoke.error.message}
        </Text>
      )}
    </div>
  )
}
