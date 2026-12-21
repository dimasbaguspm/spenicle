package constant

const (
	AuditEntitySetting                = "setting"
	AuditEntityAccount                = "account"
	AuditEntityPayee                  = "payee"
	AuditEntityRecurring              = "recurring_rule"
	AuditEntityEntry                  = "ledger_entry"
	AuditEntityCapture                = "capture"
	AuditEntityToken                  = "api_token"
	AuditEntityUser                   = "user"
	AuditEntitySession                = "session"
	AuditEntityCategorizationRule     = "categorization_rule"
	AuditEntityBudget                 = "budget"
	AuditEntitySystem                 = "system"
	AuditEntityNotificationPreference = "notification_preference"
	AuditEntityPushSubscription       = "push_subscription"
)

const (
	AuditActionCreate      = "create"
	AuditActionUpdate      = "update"
	AuditActionReverse     = "reverse"
	AuditActionApprove     = "approve"
	AuditActionReject      = "reject"
	AuditActionRetry       = "retry"
	AuditActionGenerate    = "generate"
	AuditActionAdvance     = "advance"
	AuditActionRevoke      = "revoke"
	AuditActionStart       = "start"
	AuditActionMerge       = "merge"
	AuditActionReconcile   = "reconcile"
	AuditActionUnreconcile = "unreconcile"
	AuditActionSignIn      = "sign_in"
	AuditActionSignOut     = "sign_out"
	AuditActionPassword    = "password"
)

const (
	AuditActorUser   = "user"
	AuditActorWorker = "worker"
	AuditActorSystem = "system"
)
