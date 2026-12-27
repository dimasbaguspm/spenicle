// Package repository declares the contracts for everything outside this
// process: the database today, an extraction vendor tomorrow. Modules depend on
// these interfaces, never on a concrete adapter, which is what lets a second
// implementation plug in without touching business logic.
package repository

import (
	"context"
	"io"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

//nolint:interfacebloat // one aggregate: the entries, their postings and the chain a correction leaves behind
type Ledger interface {
	InsertEntry(ctx context.Context, entry entity.Entry) (entity.Entry, error)
	EntryByIdempotencyKey(ctx context.Context, clientID string) (entity.Entry, bool, error)
	EntryByRef(ctx context.Context, ref string) (entity.Entry, bool, error)
	ListEntries(ctx context.Context, filter entity.EntryFilter) ([]entity.Entry, error)
	SuggestNotes(ctx context.Context, query string, limit int) ([]entity.NoteSuggestion, error)
	ReverseEntry(ctx context.Context, ref, reason string, at time.Time) (entity.Entry, error)
	SetEntryReconciled(ctx context.Context, ref string, reconciled bool, at time.Time) (entity.Entry, error)
	ReconcileEntries(ctx context.Context, refs []string, reconciled bool, at time.Time) (int, error)
	ReclassifyEntries(ctx context.Context, refs []string, categoryRef string) (int, error)
	AmendEntry(
		ctx context.Context, ref string, occurredOn time.Time, note string, payeeRef *string,
	) (entity.Entry, bool, error)
	EntryRefsByIdempotencyKeys(ctx context.Context, keys []string) (map[string]string, error)
	EntryRefsByImportFileHash(ctx context.Context, fileHash string) (map[int]string, error)
	ClashCandidates(
		ctx context.Context,
		accountRef string,
		from, to time.Time,
	) ([]entity.ClashCandidate, error)
	ReplaceEntry(
		ctx context.Context,
		ref string,
		replacement entity.Entry,
		reason string,
		at time.Time,
	) (entity.Entry, error)
}

//nolint:interfacebloat // one aggregate: the queue, its two claims, and the approval that resolves it
type Captures interface {
	InsertCapture(ctx context.Context, capture entity.Capture) (entity.Capture, error)
	InsertCaptureWithArtifact(
		ctx context.Context,
		capture entity.Capture,
		artifact entity.Artifact,
	) (entity.Capture, entity.Artifact, error)
	CaptureByDedupeKey(ctx context.Context, key string) (entity.Capture, bool, error)
	CaptureByIdempotencyKey(ctx context.Context, clientID string) (entity.Capture, bool, error)
	CaptureByRef(ctx context.Context, ref string) (entity.Capture, bool, error)
	ListCaptures(ctx context.Context, filter entity.CaptureFilter) ([]entity.Capture, error)
	UpdateCapture(ctx context.Context, capture entity.Capture) (entity.Capture, error)
	UpdateCaptureIfUnresolved(ctx context.Context, capture entity.Capture) (entity.Capture, error)
	Approve(ctx context.Context, capture entity.Capture, entry entity.Entry) (entity.Entry, error)
	ClaimExtraction(ctx context.Context, ref string) (entity.Capture, bool, error)
	ClaimExtractions(ctx context.Context, limit int) ([]entity.Capture, error)
	ClaimPolls(ctx context.Context, limit int) ([]entity.Capture, error)
	AnyExtractingOnRail(ctx context.Context, rail string) (bool, error)
}

type Accounts interface {
	CountAccounts(ctx context.Context) (int, error)
	CreateAccountWithParent(
		ctx context.Context, name, kind, currency, parentRef, metadata string,
	) (entity.Account, error)
	FindAccount(ctx context.Context, name, kind string) (entity.Account, bool, error)
	AccountByRef(ctx context.Context, ref string) (entity.Account, bool, error)
	UpdateAccount(ctx context.Context, account entity.Account) (entity.Account, error)
	MergeAccounts(ctx context.Context, from, into entity.Account) (int, error)
	ListAccounts(ctx context.Context, filter entity.AccountFilter) ([]entity.Account, error)
	BalancesByAccount(ctx context.Context, on time.Time) (map[string]int64, error)
	ReconciledByAccount(ctx context.Context, on time.Time) (map[string]int64, error)
}

type Artifacts interface {
	InsertArtifact(ctx context.Context, artifact entity.Artifact) (entity.Artifact, error)
	ArtifactByCaptureRef(ctx context.Context, captureRef string) (entity.Artifact, bool, error)
	ExpiredArtifacts(ctx context.Context, rejectedBefore time.Time, limit int) ([]entity.Artifact, error)
	MarkArtifactDeleted(ctx context.Context, ref string, at time.Time) (bool, error)
	AnotherLiveArtifactBySHA(ctx context.Context, sha, excludeRef string) (bool, error)
}

type ArtifactFiles interface {
	Open(ctx context.Context, sha string) (io.ReadCloser, error)
}

type System interface {
	SchemaVersion(ctx context.Context) (int, error)
	Ping(ctx context.Context) error
	Setting(ctx context.Context, key string) (string, bool, error)
	SetSetting(ctx context.Context, key, value string) error
	CreateSetting(ctx context.Context, key, value string) (bool, error)
	RecordSystemStart(ctx context.Context, event entity.SystemStarted) error
	CompleteSetup(
		ctx context.Context,
		setup entity.Setup,
		expectedSettings, settingsValue string,
		name string,
		password entity.PasswordHash,
	) error
}

type Audit interface {
	ListAudit(ctx context.Context, filter entity.AuditFilter) ([]entity.Audit, error)
}

//nolint:interfacebloat // one aggregate: subscriptions, preferences and the outbox share one lifecycle
type Notifications interface {
	UpsertPushSubscription(
		ctx context.Context,
		subscription entity.PushSubscription,
		now time.Time,
	) (entity.PushSubscription, bool, error)
	PushSubscriptionByRef(ctx context.Context, ref string) (entity.PushSubscription, bool, error)
	TouchPushSubscription(ctx context.Context, ref string, at time.Time) error
	RevokePushSubscription(
		ctx context.Context,
		ref string,
		at time.Time,
	) (entity.PushSubscription, bool, error)
	ListActivePushSubscriptions(
		ctx context.Context,
		sessionRef string,
	) ([]entity.PushSubscription, error)
	ListNotificationPreferences(ctx context.Context) ([]entity.NotificationPreference, error)
	SaveNotificationPreference(
		ctx context.Context,
		preference entity.NotificationPreference,
	) (entity.NotificationPreference, error)
	LatestTestCreatedAt(ctx context.Context, sessionRef string) (time.Time, bool, error)
	EnqueueNotificationDeliveries(
		ctx context.Context,
		deliveries []entity.NotificationDelivery,
	) (int, error)
	ClaimDueNotifications(
		ctx context.Context,
		now, staleBefore time.Time,
		limit int,
	) ([]entity.NotificationDelivery, error)
	MarkNotificationSent(ctx context.Context, ref string, at time.Time) error
	MarkNotificationRetry(ctx context.Context, ref string, next time.Time, message string) error
	MarkNotificationFailed(ctx context.Context, ref, message string, at time.Time) error
	MarkNotificationExpired(ctx context.Context, ref string, at time.Time) error
	PruneNotifications(ctx context.Context, before time.Time) (int, error)
}

type Tokens interface {
	InsertToken(ctx context.Context, token entity.Token) (entity.Token, error)
	TokenByDigest(ctx context.Context, digest string) (entity.Token, bool, error)
	ListTokens(ctx context.Context, filter entity.TokenFilter) ([]entity.Token, error)
	RevokeToken(ctx context.Context, ref string, at time.Time) (entity.Token, bool, error)
	TouchToken(ctx context.Context, ref string, at time.Time) error
}

type Users interface {
	User(ctx context.Context) (entity.User, bool, error)
	CreateUser(ctx context.Context, user entity.User) (entity.User, error)
	SetUserPassword(ctx context.Context, hash entity.PasswordHash, at time.Time) (entity.User, error)
	SetUserName(ctx context.Context, name, at string) (entity.User, error)
}

type Sessions interface {
	InsertSession(ctx context.Context, session entity.Session) (entity.Session, error)
	SessionByDigest(ctx context.Context, digest string) (entity.Session, bool, error)
	ListSessions(ctx context.Context, filter entity.SessionFilter) ([]entity.Session, error)
	TouchSession(ctx context.Context, ref string, at time.Time) error
	RevokeSession(ctx context.Context, ref string, at time.Time) (entity.Session, bool, error)
	RevokeSessions(ctx context.Context, userRef string, at time.Time) (int, error)
}

type Payees interface {
	CreatePayee(ctx context.Context, payee entity.Payee) (entity.Payee, error)
	PayeeByRef(ctx context.Context, ref string) (entity.Payee, bool, error)
	ListPayees(ctx context.Context, filter entity.PayeeFilter) ([]entity.Payee, error)
	UpdatePayee(ctx context.Context, payee entity.Payee) (entity.Payee, error)
	MergePayees(ctx context.Context, from, into entity.Payee, relabelEntries bool) (int, error)
}

type Connections interface {
	ConnectionByProvider(ctx context.Context, provider string) (entity.Connection, bool, error)
	SaveConnection(ctx context.Context, connection entity.Connection) (entity.Connection, error)
	RevokeConnection(ctx context.Context, ref string, at time.Time) (entity.Connection, bool, error)
}

//nolint:interfacebloat // one SQLite adapter owns the analytics reads; splitting it renames the same dep
type Analytics interface {
	MonthlyTotals(ctx context.Context, filter entity.AnalyticsFilter) ([]entity.MonthTotal, error)
	CategoryTotals(
		ctx context.Context,
		filter entity.AnalyticsFilter,
		kind string,
	) ([]entity.CategoryTotal, error)
	CategoryTotalsByRoot(
		ctx context.Context,
		filter entity.AnalyticsFilter,
		kind string,
	) ([]entity.CategoryTotal, error)
	CategoryTotalsByMonth(
		ctx context.Context,
		filter entity.AnalyticsFilter,
		kind string,
	) ([]entity.CategoryMonthlyTotal, error)
	CaptureCount(ctx context.Context, from, to time.Time, status string) (int, error)
	PayeeTotals(
		ctx context.Context,
		filter entity.AnalyticsFilter,
		kind string,
	) ([]entity.PayeeTotal, error)
	AccountFlows(ctx context.Context, filter entity.AnalyticsFilter) ([]entity.AccountFlow, error)
	LedgerStats(ctx context.Context, filter entity.AnalyticsFilter) (entity.LedgerStats, error)
	FocusMonths(ctx context.Context, ref string, from, to time.Time) ([]entity.MonthTotal, error)
	PayeeInsights(ctx context.Context, filter entity.AnalyticsFilter) ([]entity.PayeeInsight, error)
	AccountReport(
		ctx context.Context,
		filter, balanceFilter entity.AnalyticsFilter,
	) (entity.AccountReport, error)
	HabitReport(ctx context.Context, filter entity.AnalyticsFilter) (entity.HabitReport, error)
}

type Budgets interface {
	CreateBudget(ctx context.Context, budget entity.Budget) (entity.Budget, error)
	BudgetByRef(ctx context.Context, ref string) (entity.Budget, bool, error)
	ListBudgetVersions(ctx context.Context, accountRef string) ([]entity.Budget, error)
	ReplaceBudget(
		ctx context.Context,
		current entity.Budget,
		next entity.Budget,
		at time.Time,
	) (entity.Budget, error)
	ArchiveBudget(ctx context.Context, ref string, at time.Time) (entity.Budget, bool, error)
}

type CustomQueries interface {
	CreateCustomQuery(ctx context.Context, query entity.CustomQuery) (entity.CustomQuery, error)
	CustomQueryByRef(ctx context.Context, ref string) (entity.CustomQuery, bool, error)
	UpdateCustomQuery(ctx context.Context, query entity.CustomQuery) (entity.CustomQuery, error)
	ListCustomQueries(ctx context.Context) ([]entity.CustomQuery, error)
}

type Recurring interface {
	CreateRecurring(ctx context.Context, rule entity.Recurring) (entity.Recurring, error)
	RecurringByRef(ctx context.Context, ref string) (entity.Recurring, bool, error)
	ListRecurring(ctx context.Context, filter entity.RecurringFilter) ([]entity.Recurring, error)
	DueRecurring(ctx context.Context, asOf time.Time, limit int) ([]entity.Recurring, error)
	UpdateRecurring(ctx context.Context, rule entity.Recurring) (entity.Recurring, error)
	AdvanceRecurring(
		ctx context.Context,
		ref string,
		from, to, postedAt time.Time,
	) (bool, error)
	EndRecurring(ctx context.Context, ref string) error
}

//nolint:interfacebloat // one SQLite adapter owns the import tables; splitting it renames the same dep
type Imports interface {
	InsertImportBatch(ctx context.Context, batch entity.ImportBatch) (entity.ImportBatch, error)
	InsertImportBatchWithEvent(
		ctx context.Context,
		batch entity.ImportBatch,
		event entity.ImportEvent,
	) (entity.ImportBatch, error)
	ImportBatchByRef(ctx context.Context, ref string) (entity.ImportBatch, bool, error)
	ImportBatchByIdempotencyKey(ctx context.Context, clientID string) (entity.ImportBatch, bool, error)
	ListImportBatches(ctx context.Context, filter entity.ImportFilter) ([]entity.ImportBatch, error)
	CloseImportBatch(
		ctx context.Context,
		ref, status, expected string,
		at time.Time,
		event entity.ImportEvent,
	) (entity.ImportBatch, error)
	ImportRows(ctx context.Context, batchRef string) ([]entity.ImportRow, error)
	EditImportRow(
		ctx context.Context,
		row entity.ImportRow,
		expiresAt time.Time,
		events []entity.ImportEvent,
	) (entity.ImportRow, error)
	ExpiredImportBatches(ctx context.Context, now time.Time, limit int) ([]entity.ImportBatch, error)
	DropImportBatch(ctx context.Context, ref string, event entity.ImportEvent) (int, error)
	BeginImportCommit(ctx context.Context, ref string) (bool, error)
	InsertImportUpload(ctx context.Context, upload entity.ImportUpload) (entity.ImportUpload, error)
	ImportUploadByIdempotencyKey(ctx context.Context, clientID string) (entity.ImportUpload, bool, error)
	ImportUploadByRef(ctx context.Context, ref string) (entity.ImportUpload, bool, error)
	AppendImportChunk(
		ctx context.Context,
		ref string,
		index int,
		bytes int64,
		chunkHash string,
		at time.Time,
	) (bool, error)
	CompleteImportUpload(ctx context.Context, ref, fileHash string, at time.Time) (bool, error)
	ExpiredImportUploads(ctx context.Context, before time.Time, limit int) ([]entity.ImportUpload, error)
	DropImportUpload(ctx context.Context, ref string) (int, error)
	AnotherImportBatchByHash(ctx context.Context, fileHash, excludeRef string) (bool, error)
}

type ImportEvents interface {
	InsertImportEvent(ctx context.Context, event entity.ImportEvent) (entity.ImportEvent, error)
	ListImportEvents(ctx context.Context, filter entity.ImportEventFilter) ([]entity.ImportEvent, error)
}

type Assistant interface {
	CreateAssistantConversation(
		ctx context.Context, conversation entity.AssistantConversation,
	) (entity.AssistantConversation, error)
	AssistantConversationByRef(
		ctx context.Context, ref string,
	) (entity.AssistantConversation, bool, error)
	ListAssistantConversations(
		ctx context.Context, limit int,
	) ([]entity.AssistantConversation, error)
	UpdateAssistantConversation(
		ctx context.Context, ref, title string, at time.Time,
	) (entity.AssistantConversation, error)
	AppendAssistantMessage(
		ctx context.Context, message entity.AssistantMessage,
	) (entity.AssistantMessage, error)
	ListAssistantMessages(
		ctx context.Context, conversationRef string,
	) ([]entity.AssistantMessage, error)
	CreateAssistantProposal(
		ctx context.Context, proposal entity.AssistantProposal,
	) (entity.AssistantProposal, error)
	AssistantProposalByRef(
		ctx context.Context, ref string,
	) (entity.AssistantProposal, bool, error)
	ListAssistantProposals(
		ctx context.Context, conversationRef string,
	) ([]entity.AssistantProposal, error)
	SetAssistantProposalStatus(
		ctx context.Context, ref, status, resultRef string, at time.Time,
	) (entity.AssistantProposal, error)
}

// Exporter reads whole tables for the export document: no filter, no cursor and
// no limit. Paging a table that is ordered by something other than id drops the
// rows behind the cursor, and a single user's ledger fits in memory anyway.
type Exporter interface {
	AllAccounts(ctx context.Context) ([]entity.Account, error)
	AllPayees(ctx context.Context) ([]entity.Payee, error)
	AllCaptures(ctx context.Context) ([]entity.Capture, error)
	AllRecurring(ctx context.Context) ([]entity.Recurring, error)
	AllCategorizationRules(ctx context.Context) ([]entity.CategorizationRule, error)
}

type RateSource interface {
	Daily(ctx context.Context) ([]entity.Rate, error)
}

type RateStore interface {
	SaveRates(ctx context.Context, rates []entity.Rate) error
	RateOn(ctx context.Context, base, quote string, on time.Time) (entity.Rate, bool, error)
	RateOnOrBefore(ctx context.Context, base, quote string, on time.Time) (entity.Rate, bool, error)
	ListRates(ctx context.Context) ([]entity.Rate, error)
	SheetOn(ctx context.Context, on time.Time) ([]entity.Rate, error)
	RateDays(ctx context.Context, limit int) ([]time.Time, error)
}

type Exports interface {
	InsertExport(ctx context.Context, job entity.Export) (entity.Export, error)
	InsertExportWithEvent(
		ctx context.Context,
		job entity.Export,
		event entity.ExportEvent,
	) (entity.Export, error)
	ExportByRef(ctx context.Context, ref string) (entity.Export, bool, error)
	ExportByIdempotencyKey(ctx context.Context, clientID string) (entity.Export, bool, error)
	ListExports(ctx context.Context, filter entity.ExportFilter) ([]entity.Export, error)
	FinishExport(ctx context.Context, job entity.Export) (entity.Export, error)
	FailExport(ctx context.Context, ref, message string, at time.Time) (entity.Export, error)
	ExpireExport(ctx context.Context, ref string, at time.Time) (bool, error)
	ClearExportBlob(ctx context.Context, ref string) error
	AnotherExportByHash(ctx context.Context, fileHash, excludeRef string) (bool, error)
}

type ExportQueue interface {
	QueuedExports(ctx context.Context, limit int) ([]entity.Export, error)
	ClaimExport(ctx context.Context, ref string, at time.Time) (bool, error)
	RequeueExport(ctx context.Context, ref string) (bool, error)
	StaleExports(ctx context.Context, startedBefore time.Time, limit int) ([]entity.Export, error)
	ExpiredExports(ctx context.Context, now time.Time, limit int) ([]entity.Export, error)
}

type ExportEvents interface {
	InsertExportEvent(ctx context.Context, event entity.ExportEvent) (entity.ExportEvent, error)
	ListExportEvents(ctx context.Context, filter entity.ExportEventFilter) ([]entity.ExportEvent, error)
}

type Categorization interface {
	CreateRule(ctx context.Context, rule entity.CategorizationRule) (entity.CategorizationRule, error)
	RuleByRef(ctx context.Context, ref string) (entity.CategorizationRule, bool, error)
	ListRules(ctx context.Context, filter entity.CategorizationFilter) ([]entity.CategorizationRule, error)
	UpdateRule(ctx context.Context, rule entity.CategorizationRule) (entity.CategorizationRule, error)
	ListLiveRules(ctx context.Context) ([]entity.CategorizationRule, error)
}
