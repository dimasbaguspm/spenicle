package routes

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/internal/constant"
)

// ScopedRoutes are reached by a session, or by a token carrying the scope named
// beside each pattern. The scope is the floor, not the whole answer: a handler may
// demand one more for the action it takes.
func ScopedRoutes(api *handlers.Server) []Route {
	out := settingsRoutes(api)
	out = append(out, budgetRoutes(api)...)
	out = append(out, ledgerRoutes(api)...)

	return out
}

// settingsRoutes are the reads that describe the instance rather than move money:
// the shell's own payloads, the dashboard, the analytics views and the rules that
// suggest a category.
func settingsRoutes(api *handlers.Server) []Route {
	return []Route{
		scoped(http.MethodGet, "/api/settings", constant.ScopeSettingsRead, api.GetSettings),
		scoped(http.MethodGet, "/api/meta", constant.ScopeSettingsRead, api.GetMeta),

		scoped(http.MethodGet, "/api/dashboard", constant.ScopeDashboardRead, api.GetDashboard),

		scoped(http.MethodGet, "/api/analytics/months",
			constant.ScopeAnalyticsRead, api.MonthlyAnalytics),
		scoped(http.MethodGet, "/api/analytics/categories",
			constant.ScopeAnalyticsRead, api.CategoryAnalytics),
		scoped(http.MethodGet, "/api/analytics/overview",
			constant.ScopeAnalyticsRead, api.OverviewAnalytics),
		scoped(http.MethodGet, "/api/analytics/focus",
			constant.ScopeAnalyticsRead, api.FocusAnalytics),
		scoped(http.MethodGet, "/api/analytics/payees",
			constant.ScopeAnalyticsRead, api.PayeeAnalytics),
		scoped(http.MethodGet, "/api/analytics/accounts",
			constant.ScopeAnalyticsRead, api.AccountAnalytics),
		scoped(http.MethodGet, "/api/analytics/habits",
			constant.ScopeAnalyticsRead, api.HabitAnalytics),
		scoped(http.MethodPost, "/api/analytics/custom",
			constant.ScopeAnalyticsWrite, api.CreateCustomQuery),
		scoped(http.MethodPatch, "/api/analytics/custom/{ref}",
			constant.ScopeAnalyticsWrite, api.PatchCustomQuery),
		scoped(http.MethodGet, "/api/analytics/custom/{ref}",
			constant.ScopeAnalyticsRead, api.RunCustomQuery),

		scoped(http.MethodGet, "/api/categorization/rules",
			constant.ScopeCategorizationRead, api.ListCategorizationRules),
		scoped(http.MethodPost, "/api/categorization/rules",
			constant.ScopeCategorizationWrite, api.CreateCategorizationRule),
		scoped(http.MethodPatch, "/api/categorization/rules/{ref}",
			constant.ScopeCategorizationWrite, api.PatchCategorizationRule),
		scoped(http.MethodGet, "/api/categorization/suggest",
			constant.ScopeCategorizationRead, api.SuggestCategory),
	}
}
