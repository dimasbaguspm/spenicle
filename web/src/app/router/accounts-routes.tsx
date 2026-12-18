import { createRoute, lazyRouteComponent } from '@tanstack/react-router'

import { rootRoute } from './root'
import { entityRangeSearch, entrySearch, listSearch } from './search'

const loadAccounts = () => import('@/features/accounts/pages/accounts')
const loadAccountNew = () => import('@/features/accounts/pages/account-new')
const loadAccountEdit = () => import('@/features/accounts/pages/account-edit')
const loadAccountDetail = () => import('@/features/accounts/pages/account-detail')
const loadCategoryDetail = () => import('@/features/accounts/pages/category-detail')
const loadAccountAnalytics = () => import('@/features/accounts/pages/account-analytics')
const loadCategoryAnalytics = () => import('@/features/accounts/pages/category-analytics')
const loadPayees = () => import('@/features/payees/pages/payees')
const loadPayeeNew = () => import('@/features/payees/pages/payee-new')
const loadPayeeEdit = () => import('@/features/payees/pages/payee-edit')
const loadPayeeDetail = () => import('@/features/payees/pages/payee-detail')
const loadPayeeAnalytics = () => import('@/features/payees/pages/payee-analytics')

const accountsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/accounts',
  validateSearch: listSearch,
  component: lazyRouteComponent(loadAccounts, 'AccountsPage'),
})

const newAccountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/accounts/new',
  component: lazyRouteComponent(loadAccountNew, 'NewAccountPage'),
})

const accountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/accounts/$ref',
  validateSearch: entrySearch,
  component: lazyRouteComponent(loadAccountDetail, 'AccountDetailPage'),
})

const accountEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/accounts/$ref/edit',
  component: lazyRouteComponent(loadAccountEdit, 'AccountEditPage'),
})

const accountAnalyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/accounts/$ref/analytics',
  validateSearch: entityRangeSearch,
  component: lazyRouteComponent(loadAccountAnalytics, 'AccountAnalyticsPage'),
})

const categoriesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/categories',
  validateSearch: listSearch,
  component: lazyRouteComponent(loadAccounts, 'CategoriesPage'),
})

const newCategoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/categories/new',
  component: lazyRouteComponent(loadAccountNew, 'NewCategoryPage'),
})

const categoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/categories/$ref',
  validateSearch: entrySearch,
  component: lazyRouteComponent(loadCategoryDetail, 'CategoryDetailPage'),
})

const categoryEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/categories/$ref/edit',
  component: lazyRouteComponent(loadAccountEdit, 'CategoryEditPage'),
})

const categoryAnalyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/categories/$ref/analytics',
  validateSearch: entityRangeSearch,
  component: lazyRouteComponent(loadCategoryAnalytics, 'CategoryAnalyticsPage'),
})

const payeesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/payees',
  validateSearch: listSearch,
  component: lazyRouteComponent(loadPayees, 'PayeesPage'),
})

const newPayeeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/payees/new',
  component: lazyRouteComponent(loadPayeeNew, 'NewPayeePage'),
})

const payeeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/payees/$ref',
  validateSearch: entrySearch,
  component: lazyRouteComponent(loadPayeeDetail, 'PayeeDetailPage'),
})

const payeeEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/payees/$ref/edit',
  component: lazyRouteComponent(loadPayeeEdit, 'PayeeEditPage'),
})

const payeeAnalyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/payees/$ref/analytics',
  validateSearch: entityRangeSearch,
  component: lazyRouteComponent(loadPayeeAnalytics, 'PayeeAnalyticsPage'),
})

export const accountsRoutes = [
  accountsRoute,
  newAccountRoute,
  accountRoute,
  accountEditRoute,
  accountAnalyticsRoute,
  categoriesRoute,
  newCategoryRoute,
  categoryRoute,
  categoryEditRoute,
  categoryAnalyticsRoute,
  payeesRoute,
  newPayeeRoute,
  payeeRoute,
  payeeEditRoute,
  payeeAnalyticsRoute,
] as const
