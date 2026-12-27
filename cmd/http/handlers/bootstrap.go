package handlers

import (
	"context"
	"net/http"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
)

type bootstrapResponse struct {
	SetupCompleted    bool     `json:"setup_completed"`
	BaseCurrency      string   `json:"base_currency"      maxLength:"3"             minLength:"3"`
	Timezone          string   `json:"timezone"`
	Currencies        []string `json:"currencies"`
	ExtractionEnabled bool     `json:"extraction_enabled"`
	AIAssistance      bool     `json:"ai_assistance"`
	Version           string   `json:"version"`
	StartedAt         string   `format:"date-time"        json:"started_at"`
	SchemaVersion     int      `json:"schema_version"`
	WorkerLastRunAt   string   `format:"date-time"        json:"worker_last_run_at"`
	// the upload ceiling this instance enforces, so a client can refuse a file before sending it
	ArtifactMaxBytes    int64 `json:"artifact_max_bytes"    minimum:"0"`
	GoogleSignInEnabled bool  `json:"google_signin_enabled"`
}

// @Summary     Public boot state: has onboarding finished?
// @Description The one read a client needs before it holds a credential, and the only fact it carries that decides a screen: `setup_completed` reports the `POST /api/setup` marker, so false means sign in and finish the wizard, true means the ledger is open. There is no "claimable": an instance is protected from the first boot, with the password it generated and printed once, so this route never says whether someone may walk in. It also carries the boot state — `version`, `started_at`, `schema_version` and the worker's `worker_last_run_at` — plus the upload ceiling, so a client can price what it can send. No account, no amount and no secret is read.
// @Tags        system
// @Produce     json
// @Success     200 {object} bootstrapResponse
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/bootstrap [get]
func (s *Server) Bootstrap(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Bootstrap.Get")
	defer endSpan()

	settings, err := s.deps.Settings.Load(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	extractionConfig, err := s.deps.Settings.LoadExtraction(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	_, completed, err := s.deps.Health.Setting(ctx, constant.SettingSetupCompletedAt)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	schemaVersion, err := s.deps.Health.SchemaVersion(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	lastRun, _, err := s.deps.Health.Setting(ctx, constant.SettingWorkerLastRunAt)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	currencies, err := s.deps.Rates.Supported(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	extras, err := s.bootstrapExtras(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, bootstrapResponse{
		SetupCompleted:      completed,
		BaseCurrency:        settings.BaseCurrency,
		Timezone:            settings.Timezone,
		Currencies:          currencies,
		ExtractionEnabled:   extractionConfig.Enabled(),
		AIAssistance:        extras.assistant,
		Version:             s.deps.Version,
		StartedAt:           s.deps.StartedAt.UTC().Format(constant.TimestampLayout),
		SchemaVersion:       schemaVersion,
		WorkerLastRunAt:     lastRun,
		ArtifactMaxBytes:    s.deps.MaxArtifactBytes,
		GoogleSignInEnabled: extras.googleSignIn,
	})
}

type bootstrapExtras struct {
	googleSignIn bool
	assistant    bool
}

func (s *Server) bootstrapExtras(ctx context.Context) (bootstrapExtras, error) {
	googleStatus, err := s.deps.Google.Status(ctx)
	if err != nil {
		return bootstrapExtras{}, err
	}

	assistantEnabled, err := s.assistantConfigured(ctx)
	if err != nil {
		return bootstrapExtras{}, err
	}

	return bootstrapExtras{
		googleSignIn: googleStatus.ClientConfigured && googleStatus.Linked,
		assistant:    assistantEnabled,
	}, nil
}
