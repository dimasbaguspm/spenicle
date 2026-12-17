import { createRoute, lazyRouteComponent } from '@tanstack/react-router'

import { rootRoute } from './root'

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  component: lazyRouteComponent(() => import('@/features/settings/pages/settings'), 'SettingsPage'),
})

const settingsActivityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings/activity',
  component: lazyRouteComponent(() => import('@/features/audit/pages/activity'), 'ActivityPage'),
})

const settingsAppearanceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings/appearance',
  component: lazyRouteComponent(
    () => import('@/features/settings/pages/appearance'),
    'AppearancePage',
  ),
})

const settingsLanguageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings/language',
  component: lazyRouteComponent(() => import('@/features/settings/pages/language'), 'LanguagePage'),
})

const settingsNotificationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings/notifications',
  component: lazyRouteComponent(
    () => import('@/features/notifications/pages/notifications'),
    'NotificationsPage',
  ),
})

const settingsPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings/password',
  component: lazyRouteComponent(() => import('@/features/auth/pages/password'), 'PasswordPage'),
})

export const settingsRoutes = [
  settingsRoute,
  settingsActivityRoute,
  settingsAppearanceRoute,
  settingsLanguageRoute,
  settingsNotificationsRoute,
  settingsPasswordRoute,
] as const
