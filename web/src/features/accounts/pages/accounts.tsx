import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowRight, Plus } from 'lucide-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'

import type { Account } from '@/shared/api/types'
import { ListSummary, type ListSummaryItem } from '@/shared/ui/primitives/list-summary'
import { ListToolbar } from '@/shared/ui/primitives/list-toolbar'
import { Panel } from '@/shared/ui/primitives/panel'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { BalanceValue } from '@/shared/ui/primitives/balance-value'
import { BalanceVisibilityToggle } from '@/shared/ui/primitives/balance-visibility-toggle'
import { Text } from '@/shared/ui/primitives/text'
import { EmptyState, SearchGlyph } from '@/shared/ui/primitives/empty'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { useAccountPages } from '../queries'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { useMoney } from '@/shared/hooks/use-money'
import { useBalanceVisibility } from '@/app/providers'
import { cn } from '@/shared/lib/cn'
import { listApiQuery, type ListSearch } from '@/shared/lib/list-query'
import { formatMoney, sumMinor } from '@/shared/lib/money'
import { AccountBalances } from '../components/account-balances'
import { accountScope, type AccountScope } from '@/shared/lib/account'
import { useAccountListCopy } from '../copy'

/** What you hold and what you owe: the balance sheet, nothing that names a purpose. */
export function AccountsPage() {
  const search = useSearch({ from: '/manage/accounts' })
  const navigate = useNavigate({ from: '/manage/accounts' })

  return (
    <ScopePage
      scope="money"
      label="account"
      newTo="/manage/accounts/new"
      otherTo="/manage/categories"
      search={search}
      onSearch={(next) => {
        void navigate({ search: next, replace: true })
      }}
    />
  )
}

/** What the money was for. A category is an account of kind expense or income, and holds nothing. */
export function CategoriesPage() {
  const search = useSearch({ from: '/manage/categories' })
  const navigate = useNavigate({ from: '/manage/categories' })

  return (
    <ScopePage
      scope="category"
      label="category"
      newTo="/manage/categories/new"
      otherTo="/manage/accounts"
      search={search}
      onSearch={(next) => {
        void navigate({ search: next, replace: true })
      }}
    />
  )
}

type ScopePageProps = {
  scope: AccountScope
  /** which of the two lists this is: the words are the catalog's, keyed off it */
  label: 'account' | 'category'
  newTo: '/manage/accounts/new' | '/manage/categories/new'
  otherTo: '/manage/accounts' | '/manage/categories'
  search: ListSearch
  onSearch: (next: ListSearch) => void
}

function sumAccounts(rows: readonly Account[]): string {
  return sumMinor(rows.map((row) => row.base_amount_minor))
}

function summaryItems(
  scope: AccountScope,
  accounts: readonly Account[],
  units: number,
  hidden: boolean,
  t: TFunction,
): ListSummaryItem[] {
  const held = accounts.filter((account) => accountScope(account.kind) === scope)
  const ofKind = (kind: string) => held.filter((account) => account.kind === kind)
  if (scope === 'money') {
    const assets = ofKind('asset')
    const liabilities = ofKind('liability')
    const assetsMinor = sumAccounts(assets)
    const liabilitiesMinor = sumAccounts(liabilities)
    const net = (BigInt(assetsMinor) + BigInt(liabilitiesMinor)).toString()
    const figure = (minor: string) => formatMoney(minor, units).toDisplay()

    return [
      {
        key: 'assets',
        label: t('account.list.summaryAssets'),
        value: <BalanceValue value={figure(assetsMinor)} hidden={hidden} />,
        hint: t('account.list.accountsCount', { count: assets.length }),
      },
      {
        key: 'liabilities',
        label: t('account.list.summaryLiabilities'),
        value: <BalanceValue value={figure(liabilitiesMinor)} hidden={hidden} />,
        hint: t('account.list.accountsCount', { count: liabilities.length }),
      },
      {
        key: 'net',
        label: t('account.list.summaryNetWorth'),
        value: <BalanceValue value={figure(net)} hidden={hidden} />,
      },
    ]
  }

  const expenses = ofKind('expense')
  const incomes = ofKind('income')
  const spent = BigInt(sumAccounts(expenses))
  const received = BigInt(sumAccounts(incomes))
  const spentMagnitude = spent < 0n ? -spent : spent
  const receivedMagnitude = received < 0n ? -received : received
  const net = receivedMagnitude - spentMagnitude

  return [
    {
      key: 'spent',
      label: t('account.list.summarySpent'),
      value: formatMoney(spentMagnitude.toString(), units).toDisplay(),
      hint: t('account.list.categoriesCount', { count: expenses.length }),
    },
    {
      key: 'received',
      label: t('account.list.summaryReceived'),
      value: formatMoney(receivedMagnitude.toString(), units).toDisplay(),
      hint: t('account.list.categoriesCount', { count: incomes.length }),
    },
    {
      key: 'net',
      label: t('account.list.summaryNet'),
      value: formatMoney(net.toString(), units).toDisplay(),
    },
  ]
}

/** The two index screens differ in the groups they ask for and the words they say, nothing else. */
function ScopePage({ scope, label, newTo, otherTo, search, onSearch }: ScopePageProps) {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useAccountListCopy(label)
  const accounts = useAccountPages({ limit: 50, ...listApiQuery(search) })
  const meta = useMeta()
  const money = useMoney()
  const { hidden, toggle } = useBalanceVisibility()
  const all = meta.data?.accounts ?? []

  const rows = (accounts.data?.pages.flatMap((page) => page.accounts) ?? []).filter(
    (account) => accountScope(account.kind) === scope,
  )
  const filtered = (search.q ?? '') !== '' || search.status !== undefined
  const mask = hidden && scope === 'money'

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

      {meta.data === undefined ? null : (
        <ListSummary items={summaryItems(scope, all, money.scale.units, mask, t)} />
      )}

      <ListToolbar
        search={search}
        onChange={onSearch}
        placeholder={t('account.balances.searchPlaceholder')}
        count={t('list.count', { count: rows.length })}
      />

      {accounts.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(accounts.error)}
        </Text>
      )}

      {accounts.isPending ? (
        <Panel>
          <SkeletonRows rows={3} />
        </Panel>
      ) : rows.length === 0 ? (
        <Panel>
          <EmptyState
            glyph={<SearchGlyph />}
            title={filtered ? t('common.nothingFound') : copy.emptyLabel}
            action={
              filtered ? (
                <Button
                  tone="quiet"
                  size="sm"
                  onClick={() => {
                    onSearch({})
                  }}
                >
                  {t('list.clearFilters')}
                </Button>
              ) : (
                <Link to={newTo} className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}>
                  <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
                  {copy.newLabel}
                </Link>
              )
            }
          >
            {filtered ? t('list.noMatchesBody') : copy.emptyLabel}
          </EmptyState>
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

      <div className="border-border/70 bg-surface/40 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
        <Text as="p" tone="muted" className="text-sm">
          {copy.otherLabel}
        </Text>
        <Link to={otherTo} className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}>
          {otherTo === '/manage/categories' ? t('account.categories') : t('account.accounts')}
          <ArrowRight className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
        </Link>
      </div>
    </div>
  )
}
