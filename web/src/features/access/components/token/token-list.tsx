import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import type { Token } from '@/shared/api/types'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'

import { tokenRow } from '../../model/token/row'
import { tokenScopeLabel } from '../../model/token/scope'

/**
 * Every credential this instance has handed out. Revoking is the caller's mutation, so the list
 * stays a pure rendering of rows and the screen keeps the one place a request is made.
 */
export function TokenList({
  tokens,
  onRevoke,
  revoking,
}: {
  tokens: readonly Token[]
  onRevoke: (ref: string) => void
  revoking: boolean
}) {
  const { t } = useTranslation()
  return (
    <List>
      {tokens.map((token) => {
        const row = tokenRow(token)

        return (
          <ListItem
            key={row.ref}
            className="border-border/70 flex flex-wrap items-baseline gap-3 border-t py-3 text-sm first:border-t-0"
          >
            <Link
              {...deeplink.accessToken(row.ref)}
              className="text-text hover:text-accent min-w-0 flex-1 truncate transition-colors"
            >
              {row.name}
            </Link>
            <Text as="span" tone="code" className="text-text-muted">
              {row.preview}
            </Text>
            <Text as="span" tone="caption" className="text-text-faint">
              {(token.scopes ?? []).map((scope) => tokenScopeLabel(scope, t)).join(', ')}
            </Text>
            {row.isRevoked ? (
              <Text as="span" tone="caption" className="text-text-faint">
                {t('access.tokensPage.revoked')}
              </Text>
            ) : (
              <Button
                tone="danger"
                size="sm"
                loading={revoking}
                onClick={() => {
                  onRevoke(row.ref)
                }}
              >
                {t('common.revoke')}
              </Button>
            )}
          </ListItem>
        )
      })}
    </List>
  )
}
