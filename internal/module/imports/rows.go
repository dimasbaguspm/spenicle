package imports

import (
	"context"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func (s *Service) PatchRow(
	ctx context.Context,
	ref string,
	index int64,
	update RowUpdate,
) (entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.PatchRow")
	defer endSpan()

	batch, found, err := s.batches.ImportBatchByRef(ctx, ref)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	if !found {
		return entity.ImportBatch{}, fmt.Errorf("%w: import batch %s", entity.ErrNotFound, ref)
	}

	if batch.IsCommitting() {
		return entity.ImportBatch{}, fmt.Errorf("%w: %s is %s", entity.ErrImportCommitting, ref, batch.Status)
	}

	if batch.IsClosed() {
		return entity.ImportBatch{}, fmt.Errorf("%w: %s is %s", entity.ErrImportClosed, ref, batch.Status)
	}

	rows, err := s.batches.ImportRows(ctx, batch.Ref)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	row, err := findRow(rows, index)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	now := s.clock.Now()
	previous := row.Status
	fields := update.Fields()
	rowIndex := row.RowIndex

	applyUpdate(&row, update)

	row.UpdatedAt = now
	row.EditedAt = firstEdit(row.EditedAt, now)
	row.EditedFields = mergeFields(row.EditedFields, fields)

	events := []entity.ImportEvent{
		s.makeEvent(batch, constant.ImportEventRowEdited, &rowIndex,
			jsonPayload(eventFields{Fields: fields})),
	}

	if kind := statusEvent(previous, row.Status); kind != "" {
		events = append(events, s.makeEvent(batch, kind, &rowIndex, ""))
	}

	batch.ExpiresAt = now.Add(draftTTL)
	if _, err := s.batches.EditImportRow(ctx, row, batch.ExpiresAt, events); err != nil {
		return entity.ImportBatch{}, err
	}

	return s.load(ctx, batch)
}

func (s *Service) makeEvent(
	batch entity.ImportBatch,
	kind string,
	rowIndex *int,
	payload string,
) entity.ImportEvent {
	return entity.ImportEvent{
		BatchRef: batch.Ref,
		Kind:     kind,
		RowIndex: rowIndex,
		Payload:  payload,
		Actor:    constant.ImportActorUser,
		At:       s.clock.Now(),
	}
}

func (s *Service) record(
	ctx context.Context,
	batch entity.ImportBatch,
	kind string,
	payload string,
) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.Record")
	defer endSpan()

	_, err := s.events.InsertImportEvent(ctx, s.makeEvent(batch, kind, nil, payload))
	if err != nil {
		return fmt.Errorf("record %s event: %w", kind, err)
	}

	return nil
}

func (s *Service) load(ctx context.Context, batch entity.ImportBatch) (entity.ImportBatch, error) {
	rows, err := s.batches.ImportRows(ctx, batch.Ref)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	batch.Rows = rows

	return batch, nil
}

func applyUpdate(row *entity.ImportRow, update RowUpdate) {
	if update.OccurredOn != nil {
		row.OccurredOn = *update.OccurredOn
	}

	if update.AmountMinor != nil {
		row.AmountMinor = *update.AmountMinor
	}

	if update.Description != nil {
		row.Description = *update.Description
	}

	if update.CategoryRef != nil {
		row.CategoryRef = *update.CategoryRef
	}

	if update.PayeeRef != nil {
		row.PayeeRef = *update.PayeeRef
	}

	if update.Status != nil {
		row.Status = *update.Status
	}
}

func mergeFields(existing string, added []string) string {
	seen := make(map[string]struct{}, len(added)+1)
	fields := make([]string, 0, len(added)+1)

	for _, field := range append(strings.Split(existing, ","), added...) {
		trimmed := strings.TrimSpace(field)
		if trimmed == "" {
			continue
		}

		if _, ok := seen[trimmed]; ok {
			continue
		}

		seen[trimmed] = struct{}{}
		fields = append(fields, trimmed)
	}

	sort.Strings(fields)

	return strings.Join(fields, ",")
}

func firstEdit(edited *time.Time, now time.Time) *time.Time {
	if edited != nil {
		return edited
	}

	return &now
}

func statusEvent(previous, current string) string {
	if previous == current {
		return ""
	}

	switch current {
	case constant.ImportRowStatusAccepted:
		return constant.ImportEventRowAccepted
	case constant.ImportRowStatusSkipped:
		return constant.ImportEventRowSkipped
	default:
		return ""
	}
}

func jsonPayload(value any) string {
	encoded, err := json.Marshal(value)
	if err != nil {
		return ""
	}

	return string(encoded)
}

func findRow(rows []entity.ImportRow, index int64) (entity.ImportRow, error) {
	for _, row := range rows {
		if int64(row.RowIndex) == index {
			return row, nil
		}
	}

	return entity.ImportRow{}, fmt.Errorf("%w: import row %d", entity.ErrNotFound, index)
}

func closedError(batch entity.ImportBatch) error {
	return fmt.Errorf("%w: %s is %s", entity.ErrImportClosed, batch.Ref, batch.Status)
}
