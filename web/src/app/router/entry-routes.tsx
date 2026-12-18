import { createRoute, lazyRouteComponent } from '@tanstack/react-router'

import { rootRoute } from './root'
import { analyticsSearch, entrySearch, newEntrySearch, welcomeSearch } from './search'

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: lazyRouteComponent(() => import('@/features/auth/pages/login'), 'LoginPage'),
})

const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/setup',
  component: lazyRouteComponent(() => import('@/features/onboarding/pages/setup'), 'SetupPage'),
})

const welcomeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/welcome',
  validateSearch: welcomeSearch,
  component: lazyRouteComponent(() => import('@/features/onboarding/pages/welcome'), 'WelcomePage'),
})

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  component: lazyRouteComponent(
    () => import('@/features/dashboard/pages/dashboard'),
    'DashboardPage',
  ),
})

const manageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage',
  component: lazyRouteComponent(() => import('@/features/manage/pages/manage'), 'ManagePage'),
})

const ledgerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ledger',
  validateSearch: entrySearch,
  component: lazyRouteComponent(() => import('@/features/ledger/pages/ledger'), 'LedgerPage'),
})

const newEntryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ledger/new',
  validateSearch: newEntrySearch,
  component: lazyRouteComponent(() => import('@/features/ledger/pages/ledger-new'), 'NewEntryPage'),
})

const entryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ledger/$ref',
  component: lazyRouteComponent(
    () => import('@/features/ledger/pages/entry-detail'),
    'EntryDetailPage',
  ),
})

const entryEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ledger/$ref/edit',
  component: lazyRouteComponent(
    () => import('@/features/ledger/pages/entry-edit'),
    'EntryEditPage',
  ),
})

const analyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/analytics',
  validateSearch: analyticsSearch,
  component: lazyRouteComponent(
    () => import('@/features/analytics/pages/analytics'),
    'AnalyticsPage',
  ),
})

export const entryRoutes = [
  loginRoute,
  setupRoute,
  welcomeRoute,
  dashboardRoute,
  manageRoute,
  ledgerRoute,
  newEntryRoute,
  entryRoute,
  entryEditRoute,
  analyticsRoute,
] as const
