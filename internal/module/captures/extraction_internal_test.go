package captures

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type railRecordingProvider struct {
	currentRail string
	resolved    []string
	extractors  map[string]*retryExtractor
}

//nolint:ireturn // the provider test double satisfies the extraction seam
func (p *railRecordingProvider) Current(context.Context) (extraction.Extractor, error) {
	if p.extractors[p.currentRail] == nil {
		p.extractors[p.currentRail] = &retryExtractor{}
	}

	return p.extractors[p.currentRail], nil
}

//nolint:ireturn // the provider test double satisfies the extraction seam
func (p *railRecordingProvider) For(_ context.Context, rail string) (extraction.Extractor, error) {
	p.resolved = append(p.resolved, rail)
	if p.extractors[rail] == nil {
		p.extractors[rail] = &retryExtractor{}
	}

	return p.extractors[rail], nil
}

//nolint:cyclop // one scenario asserting rail routing, the draft and the provider choice
func TestPollExtractingUsesTheRailRecordedOnTheCapture(t *testing.T) {
	ctx := t.Context()
	store, err := sqlite.New(ctx, sqlite.Config{Path: filepath.Join(t.TempDir(), "captures.db")})
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	t.Cleanup(func() { _ = store.Close(context.WithoutCancel(ctx)) })

	if err = sqlite.Migrate(ctx, store.DB()); err != nil {
		t.Fatalf("migrate: %v", err)
	}

	capture, err := store.InsertCapture(ctx, entity.Capture{
		Kind:           constant.CaptureKindManual,
		Status:         constant.CaptureStatusExtracting,
		DedupeKey:      uuid.New(),
		JobRef:         "job-1",
		ExtractionRail: entity.ExtractionProviderSnapToJSON,
		ReceivedAt:     time.Date(2026, time.February, 14, 0, 0, 0, 0, time.UTC),
	})
	if err != nil {
		t.Fatalf("insert capture: %v", err)
	}

	provider := &railRecordingProvider{
		currentRail: entity.ExtractionProviderOpenAI,
		extractors:  map[string]*retryExtractor{},
	}

	sealer, err := seal.New("0123456789abcdef")
	if err != nil {
		t.Fatalf("seal: %v", err)
	}

	service := &Service{captures: store, sealer: sealer, provider: provider}

	run, err := service.PollExtracting(ctx, 5)
	if err != nil {
		t.Fatalf("poll: %v", err)
	}

	if run.Settled != 1 {
		t.Fatalf("settled = %d, want 1", run.Settled)
	}

	if len(provider.resolved) != 1 || provider.resolved[0] != entity.ExtractionProviderSnapToJSON {
		t.Fatalf("resolved rails = %v, want the capture's snaptojson rail", provider.resolved)
	}

	if provider.extractors[entity.ExtractionProviderOpenAI] != nil {
		t.Fatal("the active provider must not poll a capture another rail submitted")
	}

	stored, found, err := store.CaptureByRef(ctx, capture.Ref)
	if err != nil || !found {
		t.Fatalf("read capture: found=%v err=%v", found, err)
	}

	if stored.Status != constant.CaptureStatusPending || stored.DraftJSON == "" {
		t.Fatalf("stored = %+v, want pending with a draft", stored)
	}
}
