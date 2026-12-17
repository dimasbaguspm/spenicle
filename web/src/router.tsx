import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router'

import { bootstrapKey } from '@/api/bootstrap'
import { queryClient } from '@/api/query'
import type { Bootstrap } from '@/api/types'
import { landing } from '@/lib/guard'
import { hasSession } from '@/lib/session'
import { captureSearch, entrySearch, messageSearch } from '@/modules'
import { AppShell } from '@/components/layouts/app-shell'
import { AccountAnalyticsPage } from '@/routes/account-analytics'
import { AccountDetailPage } from '@/routes/account-detail'
import { AccountEditPage, CategoryEditPage } from '@/routes/account-edit'
import { NewAccountPage, NewCategoryPage } from '@/routes/account-new'
import { AccountsPage, CategoriesPage } from '@/routes/accounts'
import { CategoryAnalyticsPage } from '@/routes/category-analytics'
import { CapturesIndexPage, CapturesLayout } from '@/routes/captures'
import { editCaptureRedirect } from '@/routes/captures-edit'
import { newCaptureRedirect } from '@/routes/captures-new'
import { CaptureDraftPage } from '@/routes/capture-draft'
import { CaptureReviewPage } from '@/routes/capture-detail'
import { CategoryDetailPage } from '@/routes/category-detail'
import { DashboardPage } from '@/routes/dashboard'
import { EntryDetailPage } from '@/routes/entry-detail'
import { EntryEditPage } from '@/routes/entry-edit'
import { ExportDetailPage } from '@/routes/exports-detail'
import { ExportsPage } from '@/routes/exports'
import { NewExportPage } from '@/routes/exports-new'
import { ImportReviewPage } from '@/routes/import-detail'
import { ImportsPage } from '@/routes/imports'
import { NewImportPage } from '@/routes/imports-new'
import { LedgerPage } from '@/routes/ledger'
import { NewEntryPage } from '@/routes/ledger-new'
import { LoginPage } from '@/routes/login'
import { ManagePage } from '@/routes/manage'
import { PayeeDetailPage } from '@/routes/payee-detail'
import { PayeeAnalyticsPage } from '@/routes/payee-analytics'
import { PayeeEditPage } from '@/routes/payee-edit'
import { NewPayeePage } from '@/routes/payee-new'
import { PayeesPage } from '@/routes/payees'
import { RatesPage } from '@/routes/rates'
import { AccessPage } from '@/routes/manage-access'
import { AccessSessionsPage } from '@/routes/manage-access-sessions'
import { AccessTokenNewPage } from '@/routes/manage-access-token-new'
import { AccessSessionDetailPage } from '@/routes/manage-access-session-detail'
import { AccessTokenDetailPage } from '@/routes/manage-access-token-detail'
import { AccessTokensPage } from '@/routes/manage-access-tokens'
import { RecurringPage } from '@/routes/recurring'
import { RecurringDetailPage } from '@/routes/recurring-detail'
import { EditRecurringPage } from '@/routes/recurring-edit'
import { NewRecurringPage } from '@/routes/recurring-new'
import { RulesPage } from '@/routes/rules'
import { RuleDetailPage } from '@/routes/rules-detail'
import { EditRulePage } from '@/routes/rules-edit'
import { NewRulePage } from '@/routes/rules-new'
import { SettingsPage } from '@/routes/settings'
import { ActivityPage } from '@/routes/settings-activity'
import { WelcomePage } from '@/routes/welcome'
import { AppearancePage } from '@/routes/settings-appearance'
import { NotificationsPage } from '@/routes/settings-notifications'
import { MailboxPage } from '@/routes/manage-mail'
import { MailMessagesIndexPage, MailMessagesLayout } from '@/routes/manage-mail-messages'
import { MessageDetailPage } from '@/routes/manage-message-detail'
import { PasswordPage } from '@/routes/settings-password'
import { SetupPage } from '@/routes/setup'

/** The windows an entity page offers: a comparison needs at least a year to halve. */
const entityRanges = ['12m', '24m', '36m', '60m'] as const

const entityRangeSearch = (
  raw: Record<string, unknown>,
): { range?: (typeof entityRanges)[number] } => {
  const range = entityRanges.find((value) => value === raw.range)

  return range === undefined ? {} : { range }
}

const rootRoute = createRootRoute({
  component: AppShell,
  beforeLoad: ({ location }) => {
    // the guard lives in the router, not in each screen; the instance's own answer decides whether
    // a browser holding nothing belongs on the sign-in screen or on the wizard
    const bootstrap = queryClient.getQueryData<Bootstrap>(bootstrapKey)
    const to = landing({
      pathname: location.pathname,
      signedIn: hasSession(),
      setupCompleted: bootstrap?.setup_completed ?? true,
    })

    if (to === undefined) {
      return
    }

    if (to === '/') {
      throw redirect({ to: '/' })
    }

    if (to === '/setup') {
      throw redirect({ to: '/setup' })
    }

    throw redirect({ to: '/dashboard' })
  },
})

// one declaration per route, so a path with params does not loosen the type of every other link
const loginRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: LoginPage })

const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/setup',
  component: SetupPage,
})

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  component: DashboardPage,
})

const manageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage',
  component: ManagePage,
})

const ledgerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ledger',
  validateSearch: entrySearch,
  component: LedgerPage,
})

/** The ways into a new entry: ask first, or open one of the three intakes the chooser names. */
const entryModes = ['choose', 'manual', 'photo', 'voice'] as const

const newEntryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ledger/new',
  validateSearch: (raw: Record<string, unknown>) => ({
    mode: entryModes.find((mode) => mode === raw.mode) ?? 'choose',
  }),
  component: NewEntryPage,
})

const entryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ledger/$ref',
  component: EntryDetailPage,
})

const entryEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ledger/$ref/edit',
  component: EntryEditPage,
})

const accountsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/accounts',
  component: AccountsPage,
})

const newAccountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/accounts/new',
  component: NewAccountPage,
})

const accountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/accounts/$ref',
  validateSearch: entrySearch,
  component: AccountDetailPage,
})

const accountEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/accounts/$ref/edit',
  component: AccountEditPage,
})

const accountAnalyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  validateSearch: entityRangeSearch,
  path: '/manage/accounts/$ref/analytics',
  component: AccountAnalyticsPage,
})

const categoriesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/categories',
  component: CategoriesPage,
})

const newCategoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/categories/new',
  component: NewCategoryPage,
})

const categoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/categories/$ref',
  validateSearch: entrySearch,
  component: CategoryDetailPage,
})

const categoryEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/categories/$ref/edit',
  component: CategoryEditPage,
})

const categoryAnalyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  validateSearch: entityRangeSearch,
  path: '/manage/categories/$ref/analytics',
  component: CategoryAnalyticsPage,
})

const payeesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/payees',
  component: PayeesPage,
})

const newPayeeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/payees/new',
  component: NewPayeePage,
})

const payeeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/payees/$ref',
  validateSearch: entrySearch,
  component: PayeeDetailPage,
})

const payeeEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/payees/$ref/edit',
  component: PayeeEditPage,
})

const payeeAnalyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  validateSearch: entityRangeSearch,
  path: '/manage/payees/$ref/analytics',
  component: PayeeAnalyticsPage,
})

// the charts are a third of the bundle and only one screen wants them: the route fetches its own
// chunk, so the register never pays for Recharts
const AnalyticsPage = lazyRouteComponent(() => import('@/routes/analytics'), 'AnalyticsPage')

/** The windows the analytics screen offers, spelled once: the URL carries one of these. */
const analyticsRanges = ['10y', '12m', '6m', '3m', '1m'] as const

const analyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/analytics',
  // optional on purpose: a nav tab and a dashboard link carry no range, and the screen falls back
  // to the year. The parameter only appears once someone picks another window.
  validateSearch: (raw: Record<string, unknown>): { range?: (typeof analyticsRanges)[number] } => {
    const range = analyticsRanges.find((value) => value === raw.range)

    return range === undefined ? {} : { range }
  },
  component: AnalyticsPage,
})

const capturesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/captures',
  validateSearch: captureSearch,
  component: CapturesLayout,
})

const capturesIndexRoute = createRoute({
  getParentRoute: () => capturesRoute,
  path: '/',
  component: CapturesIndexPage,
})

const captureRoute = createRoute({
  getParentRoute: () => capturesRoute,
  path: '$ref',
  component: CaptureReviewPage,
})

const captureDraftRoute = createRoute({
  getParentRoute: () => capturesRoute,
  path: '$ref/draft',
  component: CaptureDraftPage,
})

const newCaptureRoute = createRoute({
  getParentRoute: () => capturesRoute,
  path: 'new',
  beforeLoad: newCaptureRedirect,
})

const editCaptureRoute = createRoute({
  getParentRoute: () => capturesRoute,
  path: '$ref/edit',
  beforeLoad: ({ params }) => {
    editCaptureRedirect(params.ref)
  },
})

const recurringRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/recurring',
  component: RecurringPage,
})

const rulesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/rules',
  component: RulesPage,
})

const ratesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/rates',
  component: RatesPage,
})

const accessRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access',
  component: AccessPage,
})

const accessSessionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/session',
  component: AccessSessionsPage,
})

const accessTokensRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/token',
  component: AccessTokensPage,
})

const accessTokenNewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/token/new',
  component: AccessTokenNewPage,
})

const accessTokenRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/token/$ref',
  component: AccessTokenDetailPage,
})

const accessSessionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/session/$ref',
  component: AccessSessionDetailPage,
})

const welcomeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/welcome',
  component: WelcomePage,
})

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  component: SettingsPage,
})

const settingsActivityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings/activity',
  component: ActivityPage,
})

const settingsAppearanceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings/appearance',
  component: AppearancePage,
})

const settingsNotificationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings/notifications',
  component: NotificationsPage,
})

const settingsPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings/password',
  component: PasswordPage,
})

const mailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/mail',
  component: MailboxPage,
})

const mailMessagesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/mail/messages',
  validateSearch: messageSearch,
  component: MailMessagesLayout,
})

const mailMessagesIndexRoute = createRoute({
  getParentRoute: () => mailMessagesRoute,
  path: '/',
  component: MailMessagesIndexPage,
})

const mailMessageRoute = createRoute({
  getParentRoute: () => mailMessagesRoute,
  path: '$ref',
  component: MessageDetailPage,
})

const exportsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/exports',
  component: ExportsPage,
})

const importsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/imports',
  component: ImportsPage,
})

const importRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/imports/$ref',
  component: ImportReviewPage,
})

/** The four answers a settled payment can hand over, so a rule starts filled instead of empty. */
type RecurringPrefillSearch = {
  payee?: string
  account?: string
  category?: string
  amount?: string
}

const recurringPrefillSearch = (raw: Record<string, unknown>): RecurringPrefillSearch => {
  const carried: RecurringPrefillSearch = {}

  for (const key of ['payee', 'account', 'category', 'amount'] as const) {
    const value = raw[key]

    if (typeof value === 'string' && value !== '') {
      carried[key] = value
    }
  }

  return carried
}

const newRecurringRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/recurring/new',
  validateSearch: recurringPrefillSearch,
  component: NewRecurringPage,
})

const recurringDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/recurring/$ref',
  component: RecurringDetailPage,
})

const editRecurringRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/recurring/$ref/edit',
  component: EditRecurringPage,
})

const newRuleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/rules/new',
  component: NewRulePage,
})

const ruleDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/rules/$ref',
  component: RuleDetailPage,
})

const editRuleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/rules/$ref/edit',
  component: EditRulePage,
})

const newImportRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/imports/new',
  component: NewImportPage,
})

const newExportRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/exports/new',
  component: NewExportPage,
})

const exportDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/exports/$ref',
  component: ExportDetailPage,
})

export const routeTree = rootRoute.addChildren([
  loginRoute,
  setupRoute,
  dashboardRoute,
  welcomeRoute,
  manageRoute,
  ledgerRoute,
  newEntryRoute,
  entryRoute,
  entryEditRoute,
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
  analyticsRoute,
  capturesRoute.addChildren([
    capturesIndexRoute,
    captureRoute,
    captureDraftRoute,
    newCaptureRoute,
    editCaptureRoute,
  ]),
  exportsRoute,
  newExportRoute,
  exportDetailRoute,
  mailRoute,
  mailMessagesRoute.addChildren([mailMessagesIndexRoute, mailMessageRoute]),
  importsRoute,
  newImportRoute,
  importRoute,
  recurringRoute,
  newRecurringRoute,
  recurringDetailRoute,
  editRecurringRoute,
  rulesRoute,
  newRuleRoute,
  ruleDetailRoute,
  editRuleRoute,
  ratesRoute,
  accessRoute,
  accessSessionsRoute,
  accessTokensRoute,
  accessTokenNewRoute,
  accessTokenRoute,
  accessSessionRoute,
  settingsRoute,
  settingsActivityRoute,
  settingsAppearanceRoute,
  settingsNotificationsRoute,
  settingsPasswordRoute,
])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  // a screen change is one page becoming another: the browser's own transition, not a spinner
  defaultViewTransition: true,
  // back is how a phone returns from a detail screen, and it has to land where the reader left
  // the register rather than at its first row
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation is always an interface
  interface Register {
    router: typeof router
  }
}
