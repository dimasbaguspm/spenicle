package routes

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
	"github.com/dimasbaguspm/spenicle/internal/constant"
)

// ledgerRoutes move or describe money: the accounts and payees a person files
// against, the rules that recur, the entries themselves, the capture queue, the
// import and export jobs, the rates behind a foreign amount, and the journal.
func ledgerRoutes(api *handlers.Server) []Route {
	return []Route{
		scoped(http.MethodGet, "/api/accounts", constant.ScopeAccountsRead, api.ListAccounts),
		scoped(http.MethodPost, "/api/accounts", constant.ScopeAccountsWrite, api.CreateAccount),
		scoped(http.MethodPatch, "/api/accounts/{ref}",
			constant.ScopeAccountsWrite, api.PatchAccount),
		scoped(http.MethodPost, "/api/accounts/merge", constant.ScopeAccountsWrite, api.MergeAccounts),

		scoped(http.MethodGet, "/api/payees", constant.ScopePayeesRead, api.ListPayees),
		scoped(http.MethodPost, "/api/payees", constant.ScopePayeesWrite, api.CreatePayee),
		scoped(http.MethodPatch, "/api/payees/{ref}", constant.ScopePayeesWrite, api.PatchPayee),
		scoped(http.MethodPost, "/api/payees/merge", constant.ScopePayeesWrite, api.MergePayees),

		scoped(http.MethodGet, "/api/recurring", constant.ScopeRecurringRead, api.ListRecurring),
		scoped(http.MethodPost, "/api/recurring", constant.ScopeRecurringWrite, api.CreateRecurring),
		scoped(http.MethodPatch, "/api/recurring/{ref}",
			constant.ScopeRecurringWrite, api.PatchRecurring),

		scoped(http.MethodGet, "/api/entries", constant.ScopeEntriesRead, api.ListEntries),
		scoped(http.MethodGet, "/api/notes/suggestions", constant.ScopeEntriesRead, api.SuggestNotes),
		scoped(http.MethodGet, "/api/entries/{ref}", constant.ScopeEntriesRead, api.GetEntry),
		scoped(http.MethodPost, "/api/entries", constant.ScopeEntriesWrite, api.PostEntry),
		scoped(http.MethodPost, "/api/entries/reconcile",
			constant.ScopeEntriesWrite, api.ReconcileEntries),
		scoped(http.MethodPost, "/api/entries/reclassify",
			constant.ScopeEntriesWrite, api.ReclassifyEntries),
		scoped(http.MethodPatch, "/api/entries/{ref}", constant.ScopeEntriesWrite, api.PatchEntry),

		scoped(http.MethodGet, "/api/captures", constant.ScopeCapturesRead, api.ListCaptures),
		scoped(http.MethodPost, "/api/captures", constant.ScopeCapturesWrite, api.CreateCapture),
		scoped(http.MethodPatch, "/api/captures/{ref}",
			constant.ScopeCapturesWrite, api.PatchCapture),
		scoped(http.MethodGet, "/api/captures/{ref}/artifact",
			constant.ScopeCapturesRead, api.GetCaptureArtifact),

		scoped(http.MethodGet, "/api/imports", constant.ScopeImportsRead, api.ListImports),
		scoped(http.MethodPost, "/api/imports", constant.ScopeImportsWrite, api.CreateImport),
		scoped(http.MethodGet, "/api/imports/{ref}", constant.ScopeImportsRead, api.GetImport),
		scoped(http.MethodPatch, "/api/imports/{ref}", constant.ScopeImportsWrite, api.PatchImport),
		scoped(http.MethodGet, "/api/imports/{ref}/events",
			constant.ScopeImportsRead, api.ListImportEvents),
		scoped(http.MethodPatch, "/api/imports/{ref}/rows/{index}",
			constant.ScopeImportsWrite, api.PatchImportRow),

		scoped(http.MethodGet, "/api/exports", constant.ScopeExportsRead, api.ListExports),
		scoped(http.MethodPost, "/api/exports", constant.ScopeExportsWrite, api.CreateExport),
		scoped(http.MethodGet, "/api/exports/{ref}", constant.ScopeExportsRead, api.GetExport),
		scoped(http.MethodGet, "/api/exports/{ref}/events",
			constant.ScopeExportsRead, api.ListExportEvents),
		scoped(http.MethodGet, "/api/exports/{ref}/download",
			constant.ScopeExportsRead, api.DownloadExport),

		scoped(http.MethodGet, "/api/rates", constant.ScopeRatesRead, api.GetRate),
		scoped(http.MethodGet, "/api/rates/sheet", constant.ScopeRatesRead, api.GetRateSheet),
		scoped(http.MethodGet, "/api/audit", constant.ScopeAuditRead, api.ListAudit),
	}
}
