package imports

import (
	"context"
	"fmt"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func (s *Service) detect(
	ctx context.Context,
	fileHash string,
	rows []entity.ImportRow,
) ([]entity.ImportRow, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.Detect")
	defer endSpan()

	keys := make([]string, 0, len(rows))

	for _, row := range rows {
		if row.Status == constant.ImportRowStatusSkipped {
			continue
		}

		keys = append(keys, rowIdempotencyKey(fileHash, row.RowIndex))
	}

	posted, err := s.entries.EntryRefsByIdempotencyKeys(ctx, keys)
	if err != nil {
		return nil, fmt.Errorf("already imported probe: %w", err)
	}

	candidates, err := s.clashCandidates(ctx, rows)
	if err != nil {
		return nil, err
	}

	for index := range rows {
		row := &rows[index]

		if row.Status == constant.ImportRowStatusSkipped {
			continue
		}

		if ref, found := posted[rowIdempotencyKey(fileHash, row.RowIndex)]; found {
			markClash(ctx, row, constant.ImportClashAlreadyImported, ref)

			continue
		}

		if ref, kind, hit := matchClash(candidates, *row); hit {
			markClash(ctx, row, kind, ref)
		}
	}

	return rows, nil
}

func (s *Service) clashCandidates(
	ctx context.Context,
	rows []entity.ImportRow,
) ([]entity.ClashCandidate, error) {
	if len(rows) == 0 {
		return nil, nil
	}

	earliest, latest := rows[0].OccurredOn, rows[0].OccurredOn

	for _, row := range rows[1:] {
		if row.OccurredOn.Before(earliest) {
			earliest = row.OccurredOn
		}

		if row.OccurredOn.After(latest) {
			latest = row.OccurredOn
		}
	}

	return s.entries.ClashCandidates(ctx, rows[0].AccountRef,
		earliest.AddDate(0, 0, -possibleWindow), latest.AddDate(0, 0, possibleWindow))
}

func matchClash(
	candidates []entity.ClashCandidate,
	row entity.ImportRow,
) (string, string, bool) {
	amount := absolute(row.AmountMinor)

	var possible string

	for _, candidate := range candidates {
		if candidate.Currency != row.Currency || candidate.AmountMinor != amount {
			continue
		}

		if candidate.OccurredOn.Equal(row.OccurredOn) {
			return candidate.Ref, constant.ImportClashDuplicate, true
		}

		if possible == "" && daysApart(candidate.OccurredOn, row.OccurredOn) <= possibleWindow {
			possible = candidate.Ref
		}
	}

	if possible != "" {
		return possible, constant.ImportClashPossible, true
	}

	return "", "", false
}

func daysApart(left, right time.Time) int {
	days := int(right.Sub(left).Hours() / hoursPerDay)
	if days < 0 {
		return -days
	}

	return days
}

func markClash(ctx context.Context, row *entity.ImportRow, kind, ref string) {
	row.Status = constant.ImportRowStatusSkipped
	row.ClashKind = kind
	row.ClashEntryRef = ref

	telemetry.RecordImportClash(ctx, kind)
}
