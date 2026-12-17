import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Panel } from '@/shared/ui/primitives/panel'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'
import { DebounceForm, TextField } from '@/shared/ui/primitives/form'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { useAccountPages } from '../queries'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { useBalanceVisibility } from '@/app/providers'
import { BalanceVisibilityToggle } from '@/shared/ui/primitives/balance-visibility-toggle'
import { cn } from '@/shared/lib/cn'
import { AccountBalances } from '../components/account-balances'
import { accountScope, type AccountScope } from '@/shared/lib/account'
import { useAccountListCopy } from '../copy'

/** What you hold and what you owe: the balance sheet, nothing that names a purpose. */
export function AccountsPage() {
  return (
    <ScopePage
      scope="money"
      label="account"
      newTo="/manage/accounts/new"
      otherTo="/manage/categories"
    />
  )
}

/** What the money was for. A category is an account of kind expense or income, and holds nothing. */
export function CategoriesPage() {
  return (
    <ScopePage
      scope="category"
      label="category"
      newTo="/manage/categories/new"
      otherTo="/manage/accounts"
    />
  )
}

type ScopePageProps = {
  scope: AccountScope
  /** which of the two lists this is: the words are the catalog's, keyed off it */
  label: 'account' | 'category'
  newTo: '/manage/accounts/new' | '/manage/categories/new'
  otherTo: '/manage/accounts' | '/manage/categories'
}

/** The two index screens differ in the groups they ask for and the words they say, nothing else. */
function ScopePage({ scope, label, newTo, otherTo }: ScopePageProps) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useAccountListCopy(label)
  const [query, setQuery] = useState('')
  const accounts = useAccountPages({
    limit: 50,
    ...(query.trim() === '' ? {} : { query: query.trim() }),
  })
  const money = useMoney()
  const { hidden, toggle } = useBalanceVisibility()

  const rows = (accounts.data?.pages.flatMap((page) => page.accounts) ?? []).filter(
    (account) => accountScope(account.kind) === scope,
  )

  return (
    <div className="space-y-6">
      <PageHeader
        tour={copy.tour}
        items={copy.items}
        title={copy.title}
        subtitle={copy.subtitle}
        action={
          <div className="flex items-center gap-2">
            {scope === 'money' ? (
              <BalanceVisibilityToggle hidden={hidden} onToggle={toggle} className="lg:hidden" />
            ) : null}
            <Link to={newTo} className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}>
              <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {copy.newLabel}
            </Link>
          </div>
        }
      />

      <DebounceForm<{ q: string }>
        className="max-w-sm"
        defaultValues={{ q: '' }}
        onDebounce={(values) => {
          setQuery(values.q)
        }}
      >
        {() => (
          <TextField<{ q: string }>
            name="q"
            label={t('account.balances.search')}
            placeholder={t('account.balances.searchPlaceholder')}
          />
        )}
      </DebounceForm>

      {accounts.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(accounts.error)}
        </Text>
      )}

      {rows.length === 0 ? (
        <Panel gap="3" pad="md">
          {accounts.isPending ? (
            <SkeletonRows rows={3} />
          ) : (
            <Text as="p" tone="muted">
              {copy.emptyLabel}
            </Text>
          )}
          {accounts.isPending ? null : (
            <Link to={newTo} className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}>
              <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {copy.newLabel}
            </Link>
          )}
        </Panel>
      ) : (
        <div className="space-y-4">
          <AccountBalances accounts={rows} scale={money.scale} scope={scope} />

          {accounts.hasNextPage ? (
            <div className="flex justify-center">
              <Button
                tone="quiet"
                size="sm"
                loading={accounts.isFetchingNextPage}
                onClick={() => {
                  void accounts.fetchNextPage()
                }}
              >
                {t('account.balances.loadMore')}
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <Text as="p" tone="caption" className="text-text-faint">
        {copy.otherLabel}{' '}
        <Link to={otherTo} className="hover:text-text underline underline-offset-4">
          {otherTo === '/manage/categories' ? t('account.categories') : t('account.accounts')}
        </Link>
      </Text>
    </div>
  )
}
