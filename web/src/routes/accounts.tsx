import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { Panel } from '@/components/primitives/panel'
import { PageHeader } from '@/components/primitives/page-header'
import { Button, buttonStyles } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'
import { DebounceForm, TextField } from '@/components/ui/form'
import { useAccountPages } from '@/hooks/queries/use-accounts'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { AccountBalances, accountScope, type AccountScope } from '@/modules'

/** Stable crumbs: a new array on every render would re-render the trail for nothing. */
const accountCrumbs = [{ label: 'Manage', to: '/manage' }, { label: 'Accounts' }] as const
const categoryCrumbs = [{ label: 'Manage', to: '/manage' }, { label: 'Categories' }] as const

/** What you hold and what you owe: the balance sheet, nothing that names a purpose. */
export function AccountsPage() {
  return (
    <ScopePage
      scope="money"
      title="Money you hold"
      subtitle="Assets, liabilities and equity, with the balance the postings leave."
      crumbs={accountCrumbs}
      emptyLabel="No accounts yet: an entry needs one to be paid from."
      newLabel="New account"
      newTo="/manage/accounts/new"
      otherLabel="Categories are on their own screen."
      otherTo="/manage/categories"
    />
  )
}

/** What the money was for. A category is an account of kind expense or income, and holds nothing. */
export function CategoriesPage() {
  return (
    <ScopePage
      scope="category"
      title="What money was for"
      subtitle="Expense and income categories, and what each one took."
      crumbs={categoryCrumbs}
      emptyLabel="No categories yet: nothing can be filed without one."
      newLabel="New category"
      newTo="/manage/categories/new"
      otherLabel="Accounts hold the money itself."
      otherTo="/manage/accounts"
    />
  )
}

type ScopePageProps = {
  scope: AccountScope
  title: string
  subtitle: string
  crumbs: readonly { label: string }[]
  emptyLabel: string
  newLabel: string
  newTo: '/manage/accounts/new' | '/manage/categories/new'
  otherLabel: string
  otherTo: '/manage/accounts' | '/manage/categories'
}

/** The two index screens differ in the groups they ask for and the words they say, nothing else. */
function ScopePage({
  scope,
  title,
  subtitle,
  crumbs,
  emptyLabel,
  newLabel,
  newTo,
  otherLabel,
  otherTo,
}: ScopePageProps) {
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
        items={crumbs}
        title={title}
        subtitle={subtitle}
        action={
          <Link to={newTo} className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}>
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {newLabel}
          </Link>
        }
      />

      <DebounceForm<{ q: string }>
        className="bg-surface-sunken border-border sticky top-14 z-20 max-w-sm border-b py-2 lg:top-[4.5rem]"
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
              {accounts.isPending ? 'Loading' : emptyLabel}
            </Text>
            {accounts.isPending ? null : (
              <Link to={newTo} className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}>
                <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
                {newLabel}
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
        {otherLabel}{' '}
        <Link to={otherTo} className="hover:text-text underline underline-offset-4">
          Open {otherTo === '/manage/categories' ? 'categories' : 'accounts'}
        </Link>
      </Text>
    </div>
  )
}
