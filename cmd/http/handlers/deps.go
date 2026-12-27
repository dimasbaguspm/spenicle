package handlers

import (
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	"github.com/dimasbaguspm/spenicle/internal/common/ratelimit"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/module/assistant"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
	"github.com/dimasbaguspm/spenicle/internal/module/budget"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/categorization"
	"github.com/dimasbaguspm/spenicle/internal/module/connections"
	"github.com/dimasbaguspm/spenicle/internal/module/exports"
	"github.com/dimasbaguspm/spenicle/internal/module/google"
	"github.com/dimasbaguspm/spenicle/internal/module/imports"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
	"github.com/dimasbaguspm/spenicle/internal/module/ledger"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
	"github.com/dimasbaguspm/spenicle/internal/module/rates"
	"github.com/dimasbaguspm/spenicle/internal/module/settings"
	"github.com/dimasbaguspm/spenicle/internal/module/tokens"
	"github.com/dimasbaguspm/spenicle/internal/repository"
	"github.com/dimasbaguspm/spenicle/internal/repository/iconstore"
)

type Deps struct {
	Ledger           ledger.Contract
	Settings         settings.Contract
	Imports          imports.Contract
	Captures         captures.Contract
	Rates            rates.Contract
	Accounts         repository.Accounts
	Payees           repository.Payees
	Recurring        repository.Recurring
	Rules            repository.Categorization
	Categorization   categorization.Contract
	Analytics        repository.Analytics
	Budgets          budget.Contract
	CustomQueries    repository.CustomQueries
	Artifacts        repository.Artifacts
	Health           repository.System
	Audit            repository.Audit
	Tokens           tokens.Contract
	Auth             auth.Owner
	Sessions         auth.Sessions
	Google           google.Contract
	Connections      connections.Contract
	Databases        DatabaseStore
	Intake           intake.Contract
	Notifications    notifications.Contract
	Assistant        assistant.Contract
	ArtifactFiles    repository.ArtifactFiles
	ExportFiles      repository.ArtifactFiles
	Icons            *iconstore.Store
	Exports          exports.Contract
	Sealer           seal.Sealer
	Timezone         string
	Version          string
	StartedAt        time.Time
	HealthTimeout    time.Duration
	MaxBodyBytes     int64
	MaxArtifactBytes int64
	MaxIconBytes     int64
	ImportMaxBytes   int64
	PasswordLimiter  *ratelimit.Limiter
	IPResolver       *httpx.IPResolver
	Logger           *logging.Logger
}
