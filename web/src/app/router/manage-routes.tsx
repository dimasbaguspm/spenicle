import { createRoute, lazyRouteComponent } from '@tanstack/react-router'

import { rootRoute } from './root'
import { activitySearch, captureSearch, ratesSearch, recurringPrefillSearch } from './search'

const loadCaptures = () => import('@/features/captures/pages/captures')
const loadCaptureDetail = () => import('@/features/captures/pages/capture-detail')
const loadCaptureDraft = () => import('@/features/captures/pages/capture-draft')
const loadCapturesNew = () => import('@/features/captures/pages/captures-new')
const loadCapturesEdit = () => import('@/features/captures/pages/captures-edit')
const loadRecurring = () => import('@/features/recurring/pages/recurring')
const loadRecurringNew = () => import('@/features/recurring/pages/recurring-new')
const loadRecurringDetail = () => import('@/features/recurring/pages/recurring-detail')
const loadRecurringEdit = () => import('@/features/recurring/pages/recurring-edit')
const loadRules = () => import('@/features/rules/pages/rules')
const loadRuleNew = () => import('@/features/rules/pages/rules-new')
const loadRuleDetail = () => import('@/features/rules/pages/rules-detail')
const loadRuleEdit = () => import('@/features/rules/pages/rules-edit')
const loadBudgets = () => import('@/features/budgets/pages/budgets')
const loadBudgetNew = () => import('@/features/budgets/pages/budget-new')
const loadBudgetDetail = () => import('@/features/budgets/pages/budget-detail')
const loadBudgetEdit = () => import('@/features/budgets/pages/budget-edit')
const loadRates = () => import('@/features/rates/pages/rates')
const loadImports = () => import('@/features/imports/pages/imports')
const loadImportNew = () => import('@/features/imports/pages/imports-new')
const loadImportDetail = () => import('@/features/imports/pages/import-detail')
const loadExports = () => import('@/features/exports/pages/exports')
const loadExportNew = () => import('@/features/exports/pages/exports-new')
const loadExportDetail = () => import('@/features/exports/pages/exports-detail')
const loadActivity = () => import('@/features/audit/pages/activity')
const loadAppearance = () => import('@/features/settings/pages/appearance')
const loadLanguage = () => import('@/features/settings/pages/language')
const loadFont = () => import('@/features/settings/pages/font')
const loadGoogle = () => import('@/features/access/pages/google')
const loadNotifications = () => import('@/features/notifications/pages/notifications')
const loadPassword = () => import('@/features/auth/pages/password')
const loadIntegrations = () => import('@/features/settings/pages/integrations')
const loadDatabases = () => import('@/features/databases')

const capturesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/captures',
  validateSearch: captureSearch,
  component: lazyRouteComponent(loadCaptures, 'CapturesLayout'),
})

const capturesIndexRoute = createRoute({
  getParentRoute: () => capturesRoute,
  path: '/',
  component: lazyRouteComponent(loadCaptures, 'CapturesIndexPage'),
})

const captureRoute = createRoute({
  getParentRoute: () => capturesRoute,
  path: '$ref',
  component: lazyRouteComponent(loadCaptureDetail, 'CaptureReviewPage'),
})

const captureDraftRoute = createRoute({
  getParentRoute: () => capturesRoute,
  path: '$ref/draft',
  beforeLoad: async ({ params }) => {
    const { captureDraftRedirect } = await loadCaptureDraft()
    captureDraftRedirect(params.ref)
  },
})

const newCaptureRoute = createRoute({
  getParentRoute: () => capturesRoute,
  path: 'new',
  beforeLoad: async () => {
    const { newCaptureRedirect } = await loadCapturesNew()
    newCaptureRedirect()
  },
})

const editCaptureRoute = createRoute({
  getParentRoute: () => capturesRoute,
  path: '$ref/edit',
  beforeLoad: async ({ params }) => {
    const { editCaptureRedirect } = await loadCapturesEdit()
    editCaptureRedirect(params.ref)
  },
})

const recurringRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/recurring',
  component: lazyRouteComponent(loadRecurring, 'RecurringPage'),
})

const newRecurringRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/recurring/new',
  validateSearch: recurringPrefillSearch,
  component: lazyRouteComponent(loadRecurringNew, 'NewRecurringPage'),
})

const recurringDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/recurring/$ref',
  component: lazyRouteComponent(loadRecurringDetail, 'RecurringDetailPage'),
})

const editRecurringRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/recurring/$ref/edit',
  component: lazyRouteComponent(loadRecurringEdit, 'EditRecurringPage'),
})

const rulesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/rules',
  component: lazyRouteComponent(loadRules, 'RulesPage'),
})

const newRuleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/rules/new',
  component: lazyRouteComponent(loadRuleNew, 'NewRulePage'),
})

const ruleDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/rules/$ref',
  component: lazyRouteComponent(loadRuleDetail, 'RuleDetailPage'),
})

const editRuleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/rules/$ref/edit',
  component: lazyRouteComponent(loadRuleEdit, 'EditRulePage'),
})

const budgetsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/budgets',
  component: lazyRouteComponent(loadBudgets, 'BudgetsPage'),
})

const newBudgetRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/budgets/new',
  component: lazyRouteComponent(loadBudgetNew, 'NewBudgetPage'),
})

const budgetDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/budgets/$ref',
  component: lazyRouteComponent(loadBudgetDetail, 'BudgetDetailPage'),
})

const editBudgetRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/budgets/$ref/edit',
  component: lazyRouteComponent(loadBudgetEdit, 'EditBudgetPage'),
})

const ratesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/rates',
  validateSearch: ratesSearch,
  component: lazyRouteComponent(loadRates, 'RatesPage'),
})

const importsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/imports',
  component: lazyRouteComponent(loadImports, 'ImportsPage'),
})

const newImportRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/imports/new',
  component: lazyRouteComponent(loadImportNew, 'NewImportPage'),
})

const importRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/imports/$ref',
  component: lazyRouteComponent(loadImportDetail, 'ImportReviewPage'),
})

const exportsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/exports',
  component: lazyRouteComponent(loadExports, 'ExportsPage'),
})

const newExportRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/exports/new',
  component: lazyRouteComponent(loadExportNew, 'NewExportPage'),
})

const exportDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/exports/$ref',
  component: lazyRouteComponent(loadExportDetail, 'ExportDetailPage'),
})

const activityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/activity',
  validateSearch: activitySearch,
  component: lazyRouteComponent(loadActivity, 'ActivityPage'),
})

const appearanceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/appearance',
  component: lazyRouteComponent(loadAppearance, 'AppearancePage'),
})

const languageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/language',
  component: lazyRouteComponent(loadLanguage, 'LanguagePage'),
})

const googleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/access/google',
  component: lazyRouteComponent(loadGoogle, 'GooglePage'),
})

const fontRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/font',
  component: lazyRouteComponent(loadFont, 'FontPage'),
})

const notificationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/notifications',
  component: lazyRouteComponent(loadNotifications, 'NotificationsPage'),
})

const passwordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/password',
  component: lazyRouteComponent(loadPassword, 'PasswordPage'),
})

const integrationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/integrations',
  component: lazyRouteComponent(loadIntegrations, 'IntegrationsPage'),
})

const databasesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage/databases',
  component: lazyRouteComponent(loadDatabases, 'DatabasesPage'),
})

export const manageRoutes = [
  capturesRoute.addChildren([
    capturesIndexRoute,
    captureRoute,
    captureDraftRoute,
    newCaptureRoute,
    editCaptureRoute,
  ]),
  recurringRoute,
  newRecurringRoute,
  recurringDetailRoute,
  editRecurringRoute,
  rulesRoute,
  newRuleRoute,
  ruleDetailRoute,
  editRuleRoute,
  budgetsRoute,
  newBudgetRoute,
  budgetDetailRoute,
  editBudgetRoute,
  ratesRoute,
  importsRoute,
  newImportRoute,
  importRoute,
  exportsRoute,
  newExportRoute,
  exportDetailRoute,
  activityRoute,
  appearanceRoute,
  languageRoute,
  googleRoute,
  fontRoute,
  notificationsRoute,
  passwordRoute,
  integrationsRoute,
  databasesRoute,
] as const
