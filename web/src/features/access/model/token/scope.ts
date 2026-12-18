import type { TFunction } from 'i18next'

const scopeKeys: Record<string, string> = {
  '*': 'access.newToken.star',
  admin: 'access.newToken.admin',
  'entries:read': 'access.newToken.scope.entriesRead',
  'entries:write': 'access.newToken.scope.entriesWrite',
  'accounts:read': 'access.newToken.scope.accountsRead',
  'accounts:write': 'access.newToken.scope.accountsWrite',
  'payees:read': 'access.newToken.scope.payeesRead',
  'payees:write': 'access.newToken.scope.payeesWrite',
  'captures:read': 'access.newToken.scope.capturesRead',
  'captures:write': 'access.newToken.scope.capturesWrite',
  'recurring:read': 'access.newToken.scope.recurringRead',
  'recurring:write': 'access.newToken.scope.recurringWrite',
  'imports:read': 'access.newToken.scope.importsRead',
  'imports:write': 'access.newToken.scope.importsWrite',
  'exports:read': 'access.newToken.scope.exportsRead',
  'exports:write': 'access.newToken.scope.exportsWrite',
  'analytics:read': 'access.newToken.scope.analyticsRead',
  'analytics:write': 'access.newToken.scope.analyticsWrite',
  'categorization:read': 'access.newToken.scope.categorizationRead',
  'categorization:write': 'access.newToken.scope.categorizationWrite',
  'rates:read': 'access.newToken.scope.ratesRead',
  'dashboard:read': 'access.newToken.scope.dashboardRead',
  'settings:read': 'access.newToken.scope.settingsRead',
  'audit:read': 'access.newToken.scope.auditRead',
}

export function tokenScopeLabel(scope: string, t: TFunction): string {
  const key = scopeKeys[scope]

  return key === undefined ? t('access.newToken.scope.fallback') : t(key as never)
}
