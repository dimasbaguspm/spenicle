import { createRoute, lazyRouteComponent } from '@tanstack/react-router'

import { rootRoute } from './root'
import { messageSearch } from './search'

const loadMailbox = () => import('@/features/intake/pages/mailbox')
const loadMessages = () => import('@/features/intake/pages/messages')
const loadMessageDetail = () => import('@/features/intake/pages/message-detail')
const loadAccess = () => import('@/features/access/pages/access')
const loadSessions = () => import('@/features/access/pages/sessions')
const loadSessionDetail = () => import('@/features/access/pages/session-detail')
const loadTokens = () => import('@/features/access/pages/tokens')
const loadTokenNew = () => import('@/features/access/pages/token-new')
const loadTokenDetail = () => import('@/features/access/pages/token-detail')

const mailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/mail',
  component: lazyRouteComponent(loadMailbox, 'MailboxPage'),
})

const mailMessagesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/mail/messages',
  validateSearch: messageSearch,
  component: lazyRouteComponent(loadMessages, 'MailMessagesLayout'),
})

const mailMessagesIndexRoute = createRoute({
  getParentRoute: () => mailMessagesRoute,
  path: '/',
  component: lazyRouteComponent(loadMessages, 'MailMessagesIndexPage'),
})

const mailMessageRoute = createRoute({
  getParentRoute: () => mailMessagesRoute,
  path: '$ref',
  component: lazyRouteComponent(loadMessageDetail, 'MessageDetailPage'),
})

const accessRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access',
  component: lazyRouteComponent(loadAccess, 'AccessPage'),
})

const accessSessionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/session',
  component: lazyRouteComponent(loadSessions, 'AccessSessionsPage'),
})

const accessSessionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/session/$ref',
  component: lazyRouteComponent(loadSessionDetail, 'AccessSessionDetailPage'),
})

const accessTokensRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/token',
  component: lazyRouteComponent(loadTokens, 'AccessTokensPage'),
})

const accessTokenNewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/token/new',
  component: lazyRouteComponent(loadTokenNew, 'AccessTokenNewPage'),
})

const accessTokenRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/token/$ref',
  component: lazyRouteComponent(loadTokenDetail, 'AccessTokenDetailPage'),
})

export const accessRoutes = [
  mailRoute,
  mailMessagesRoute.addChildren([mailMessagesIndexRoute, mailMessageRoute]),
  accessRoute,
  accessSessionsRoute,
  accessSessionRoute,
  accessTokensRoute,
  accessTokenNewRoute,
  accessTokenRoute,
] as const
