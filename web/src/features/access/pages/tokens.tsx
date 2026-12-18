import { useMemo, useState } from 'react'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Plus, Search } from 'lucide-react'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { EmptyState, SearchGlyph } from '@/shared/ui/primitives/empty'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { useRevokeToken, useTokenList } from '../queries'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'
import { TokenList } from '../components/token/token-list'
import { tokenMatches, tokenRow } from '../model/token/row'
import { useTokensCopy } from '../copy'

type StateKey = 'access.tokensPage.all' | 'access.tokensPage.active' | 'access.tokensPage.revoked'
type UsedKey = 'access.tokensPage.any' | 'access.tokensPage.used' | 'access.tokensPage.never'

const states: readonly { key: StateKey; value: string }[] = [
  { key: 'access.tokensPage.all', value: '' },
  { key: 'access.tokensPage.active', value: 'active' },
  { key: 'access.tokensPage.revoked', value: 'revoked' },
]

const kinds: readonly { key: UsedKey; value: string }[] = [
  { key: 'access.tokensPage.any', value: '' },
  { key: 'access.tokensPage.used', value: 'used' },
  { key: 'access.tokensPage.never', value: 'never' },
]

/**
 * The tokens an agent may hold. Minting moved to a page of its own: choosing scopes is the
 * decision, and a form beside the list made it look like a side field.
 *
 * The screen answers the two questions a credential list gets asked — "which of these still open
 * the instance" and "which of these has anything ever used" — and both are narrowed on the server,
 * because `status` and `used` are columns. The search is on what a row says: the name it was given,
 * the masked preview, the scopes.
 */
export function AccessTokensPage() {
  const apiError = useApiError()
  const { t } = useTranslation()
  const copy = useTokensCopy()
  const [state, setState] = useState<'' | 'active' | 'revoked'>('')
  const [used, setUsed] = useState<'' | 'used' | 'never'>('')
  const [search, setSearch] = useState('')

  const tokens = useTokenList({
    ...(state === '' ? {} : { status: state }),
    ...(used === '' ? {} : { used }),
  })
  const revoke = useRevokeToken()

  const rows = useMemo(
    () => (tokens.data?.tokens ?? []).map((token) => ({ token, row: tokenRow(token) })),
    [tokens.data],
  )
  const shown = useMemo(() => rows.filter(({ row }) => tokenMatches(row, search)), [rows, search])
  const narrowed = search.trim() !== ''
  const live = rows.filter(({ row }) => !row.isRevoked).length

  const empty = rows.length === 0

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            {...deeplink.newToken()}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('access.newToken.title')}
          </Link>
        }
      />

      <div className="space-y-3">
        <div className="relative">
          <Search
            className="text-text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
            strokeWidth={1.75}
          />
          <TextInput
            value={search}
            placeholder={t('access.tokensPage.searchPlaceholder')}
            aria-label={t('access.tokensPage.searchLabel')}
            className="pl-9"
            onChange={(event) => {
              setSearch(event.target.value)
            }}
          />
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-56">
            <SelectInput
              value={state}
              options={states.map((row) => ({ value: row.value, label: t(row.key) }))}
              placeholder={t('access.tokensPage.everyToken')}
              aria-label={t('access.tokensPage.whetherOpen')}
              onChange={(next) => {
                setState(next === 'active' || next === 'revoked' ? next : '')
              }}
            />
          </div>
          <div className="w-full sm:w-48">
            <SelectInput
              value={used}
              options={kinds.map((row) => ({ value: row.value, label: t(row.key) }))}
              placeholder={t('access.tokensPage.usedOrNot')}
              aria-label={t('access.tokensPage.whetherUsed')}
              onChange={(next) => {
                setUsed(next === 'used' || next === 'never' ? next : '')
              }}
            />
          </div>
          <Text as="p" tone="caption" className="text-text-faint">
            {narrowed || state !== '' || used !== ''
              ? t('access.tokensPage.summaryNarrowed', {
                  shown: shown.length,
                  total: rows.length,
                })
              : t('access.tokensPage.summaryOpen', { count: rows.length, live })}
          </Text>
        </div>
      </div>

      {tokens.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(tokens.error)}
        </Text>
      )}

      <Panel>
        {empty ? (
          <EmptyState
            glyph={<SearchGlyph />}
            title={
              tokens.isPending ? t('access.tokensPage.reading') : t('access.tokensPage.emptyTitle')
            }
            action={
              <Link
                {...deeplink.newToken()}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
                {t('access.newToken.title')}
              </Link>
            }
          >
            {t('credential.tokensNote')}
          </EmptyState>
        ) : shown.length === 0 ? (
          <Text as="p" tone="muted" className="p-5 sm:p-6">
            {t('credential.nothingNamed')}
          </Text>
        ) : (
          <TokenList
            tokens={shown.map(({ token }) => token)}
            revoking={revoke.isPending}
            onRevoke={(ref) => {
              revoke.mutate(ref)
            }}
          />
        )}
      </Panel>
    </div>
  )
}
