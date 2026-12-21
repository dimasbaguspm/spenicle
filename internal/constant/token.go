package constant

// A token carries the scopes it was created with. The instance password is not a
// scope: it is the root credential, and it answers every route.
const (
	ScopeAll                 = "*"
	ScopeAdmin               = "admin"
	ScopeEntriesRead         = "entries:read"
	ScopeEntriesWrite        = "entries:write"
	ScopeCapturesRead        = "captures:read"
	ScopeCapturesWrite       = "captures:write"
	ScopeAccountsRead        = "accounts:read"
	ScopeAccountsWrite       = "accounts:write"
	ScopePayeesRead          = "payees:read"
	ScopePayeesWrite         = "payees:write"
	ScopeRecurringRead       = "recurring:read"
	ScopeRecurringWrite      = "recurring:write"
	ScopeImportsRead         = "imports:read"
	ScopeImportsWrite        = "imports:write"
	ScopeExportsRead         = "exports:read"
	ScopeExportsWrite        = "exports:write"
	ScopeAnalyticsRead       = "analytics:read"
	ScopeAnalyticsWrite      = "analytics:write"
	ScopeBudgetsRead         = "budgets:read"
	ScopeBudgetsWrite        = "budgets:write"
	ScopeAuditRead           = "audit:read"
	ScopeDashboardRead       = "dashboard:read"
	ScopeSettingsRead        = "settings:read"
	ScopeRatesRead           = "rates:read"
	ScopeCategorizationRead  = "categorization:read"
	ScopeCategorizationWrite = "categorization:write"
)

const (
	TokenStatusActive  = "active"
	TokenStatusRevoked = "revoked"

	TokenUsed   = "used"
	TokenUnused = "never"
)

// Scopes is the catalogue a token may be minted with, in the order a person picks them: the
// wildcard and `admin` first, then each group read before write. `internal/constant` owns it, so
// the API that validates a scope and the screen that offers one cannot disagree.
func Scopes() []string {
	return []string{
		ScopeAll,
		ScopeAdmin,
		ScopeEntriesRead, ScopeEntriesWrite,
		ScopeAccountsRead, ScopeAccountsWrite,
		ScopePayeesRead, ScopePayeesWrite,
		ScopeCapturesRead, ScopeCapturesWrite,
		ScopeRecurringRead, ScopeRecurringWrite,
		ScopeImportsRead, ScopeImportsWrite,
		ScopeExportsRead, ScopeExportsWrite,
		ScopeAnalyticsRead, ScopeAnalyticsWrite,
		ScopeBudgetsRead, ScopeBudgetsWrite,
		ScopeCategorizationRead, ScopeCategorizationWrite,
		ScopeRatesRead,
		ScopeDashboardRead,
		ScopeSettingsRead,
		ScopeAuditRead,
	}
}
