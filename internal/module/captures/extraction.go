package captures

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
)

func (s *Service) SubmitPending(ctx context.Context, limit int) (ExtractionRun, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.SubmitPending")
	defer endSpan()

	run := ExtractionRun{}

	extractor, err := s.currentExtractor(ctx)
	if err != nil {
		return run, err
	}

	if extractor == nil {
		return run, nil
	}

	claimed, err := s.captures.ClaimExtractions(ctx, limit)
	if err != nil {
		return run, err
	}

	for _, capture := range claimed {
		artifact, ok := s.pendingInput(ctx, capture)
		if !ok {
			run.Failed++

			continue
		}

		settled, submitErr := s.extract(ctx, extractor, capture, artifact)
		if submitErr != nil || settled.Status == constant.CaptureStatusFailed {
			run.Failed++

			continue
		}

		if opened, openErr := s.open(ctx, settled); openErr == nil {
			settled = opened
		}

		s.notifyReady(ctx, settled)

		run.Submitted++
	}

	return run, nil
}

func (s *Service) PollExtracting(ctx context.Context, limit int) (ExtractionRun, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.PollExtracting")
	defer endSpan()

	run := ExtractionRun{}

	claimed, err := s.captures.ClaimPolls(ctx, limit)
	if err != nil {
		return run, err
	}

	for _, capture := range claimed {
		extractor, extractorErr := s.extractorFor(ctx, capture.ExtractionRail)
		if extractorErr != nil {
			run.Failed++

			continue
		}

		if extractor == nil {
			continue
		}

		report, pollErr := extractor.Poll(ctx, capture.JobRef)
		if pollErr != nil {
			if errors.Is(pollErr, extraction.ErrNoPolling) {
				continue
			}

			run.Failed++

			continue
		}

		settled, applyErr := s.applyReport(ctx, capture, report)
		if applyErr != nil {
			run.Failed++

			continue
		}

		if opened, openErr := s.open(ctx, settled); openErr == nil {
			settled = opened
		}

		s.notifyReady(ctx, settled)

		run.Settled++
	}

	return run, nil
}

func (s *Service) extract(
	ctx context.Context,
	extractor extraction.Extractor,
	capture entity.Capture,
	artifact *extraction.Artifact,
) (entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.Extract")
	defer endSpan()

	if extractor == nil || artifact == nil {
		return capture, nil
	}

	report, err := extractor.Submit(ctx, *artifact)
	if err != nil {
		capture.Status = constant.CaptureStatusPending
		capture.ExtractionRail = extractor.Rail()
		capture.ExtractionModel = extractor.Model()
		capture.ExtractionError = err.Error()

		return s.captures.UpdateCaptureIfUnresolved(ctx, capture)
	}

	return s.applyReport(ctx, capture, report)
}

func (s *Service) applyReport(
	ctx context.Context,
	capture entity.Capture,
	report extraction.Report,
) (entity.Capture, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.ApplyReport")
	defer endSpan()

	capture.JobRef = report.JobRef
	capture.ExtractionRail = report.Rail
	capture.ExtractionModel = report.Model

	switch report.Status {
	case extraction.StatusCompleted:
		capture.Status = constant.CaptureStatusPending
		capture.ExtractionError = ""

		draft, err := json.Marshal(draftEnvelope{
			Data:       report.Data,
			Valid:      report.Valid,
			Violations: report.Violations,
		})
		if err != nil {
			return entity.Capture{}, fmt.Errorf("encode draft: %w", err)
		}

		if capture.DraftJSON, err = s.sealText(ctx, string(draft)); err != nil {
			return entity.Capture{}, err
		}

	case extraction.StatusFailed:
		capture.Status = constant.CaptureStatusFailed
		capture.ExtractionError = report.Error

	case extraction.StatusRunning:
		capture.Status = constant.CaptureStatusExtracting

	default:
		capture.Status = constant.CaptureStatusFailed
		capture.ExtractionError = "unknown rail status " + report.Status
	}

	return s.captures.UpdateCaptureIfUnresolved(ctx, capture)
}

// textArtifact is a dictated line filed under the name a text file would carry: the rail reads
// documents, and one sentence is the smallest document there is.
func textArtifact(line string) *extraction.Artifact {
	return &extraction.Artifact{
		Filename:    "dictation.txt",
		ContentType: "text/plain; charset=utf-8",
		Bytes:       []byte(line),
	}
}
