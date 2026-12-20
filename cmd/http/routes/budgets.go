package routes

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/internal/constant"
)

// budgetRoutes are the monthly category limits and the spending read beside them.
func budgetRoutes(api *handlers.Server) []Route {
	return []Route{
		scoped(http.MethodGet, "/api/budgets", constant.ScopeBudgetsRead, api.ListBudgets),
		scoped(http.MethodPost, "/api/budgets", constant.ScopeBudgetsWrite, api.CreateBudget),
		scoped(http.MethodGet, "/api/budgets/{ref}",
			constant.ScopeBudgetsRead, api.GetBudget),
		scoped(http.MethodPatch, "/api/budgets/{ref}",
			constant.ScopeBudgetsWrite, api.PatchBudget),
	}
}
