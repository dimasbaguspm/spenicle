import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { Panel } from '@/components/primitives/panel'
import { PageHeader } from '@/components/primitives/page-header'
import { Button, buttonStyles } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'
import { DebounceForm, TextField } from '@/components/primitives/form'
import { useAccountPages } from '@/hooks/queries/use-accounts'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import {
  AccountBalances,
  accountScope,
  accountsPage,
  categoriesPage,
  type AccountScope,
} from '@/modules'

/** What you hold and what you owe: the balance sheet, nothing that names a purpose. */
export function AccountsPage() {
  return (
    <ScopePage
      scope="money"
      copy={accountsPage}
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
      copy={categoriesPage}
      newTo="/manage/categories/new"
      otherTo="/manage/accounts"
    />
  )
}

type ScopePageProps = {
  scope: AccountScope
  /** the words this scope says: title, sentence, crumbs, empty state, action label */
  copy: typeof accountsPage | typeof categoriesPage
  newTo: '/manage/accounts/new' | '/manage/categories/new'
  otherTo: '/manage/accounts' | '/manage/categories'
}

/** The two index screens differ in the groups they ask for and the words they say, nothing else. */
function ScopePage({ scope, copy, newTo, otherTo }: ScopePageProps) {
  const [query, setQuery] = useState('')
  const accounts = useAccountPages({
    limit: 50,
    ...(query.trim() === '' ? {} : { query: query.trim() }),
  })
  const money = useMoney()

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
          <Link to={newTo} className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}>
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {copy.newLabel}
          </Link>
        }
      />

      <DebounceForm<{ q: string }>
        className="max-w-sm"
        defaultValues={{ q: '' }}
        onDebounce={(values) => {
          setQuery(values.q)
        }}
      >
        {() => <TextField<{ q: string }> name="q" label="Search" placeholder="Search" />}
      </DebounceForm>

      {accounts.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {accounts.error.message}
        </Text>
      )}

      {rows.length === 0 ? (
        <Panel>
          <div className="space-y-3 p-5 sm:p-6">
            <Text as="p" tone="muted">
              {accounts.isPending ? 'Loading' : copy.emptyLabel}
            </Text>
            {accounts.isPending ? null : (
              <Link to={newTo} className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}>
                <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
                {copy.newLabel}
              </Link>
            )}
          </div>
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
                Load more
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <Text as="p" tone="caption" className="text-text-faint">
        {copy.otherLabel}{' '}
        <Link to={otherTo} className="hover:text-text underline underline-offset-4">
          Open {otherTo === '/manage/categories' ? 'categories' : 'accounts'}
        </Link>
      </Text>
    </div>
  )
}
