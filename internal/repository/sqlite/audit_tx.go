package sqlite

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/actor"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

// withAudit runs one state change inside one transaction and appends the journal row
// that describes it in that same transaction. The write discovers what it needs —
// the inserted id, the merged rows, the name it replaced — and returns the record
// beside its result, so a change that is written without being journalled is not
// expressible through this path.
//
// A read-modify-write belongs here; a plain write whose audit row can be built from
// its arguments can use `s.WithTx` directly, and an import or export job keeps its own
// event log instead of being journalled twice.
func withAudit(
	ctx context.Context,
	store *Store,
	change func(context.Context, *sql.Tx) (auditRecord, error),
) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.WithAudit")
	defer endSpan()

	return store.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		record, changeErr := change(ctx, tx)
		if changeErr != nil {
			return changeErr
		}

		return appendAudit(ctx, tx, record)
	})
}

func appendAudit(ctx context.Context, tx *sql.Tx, record auditRecord) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.AppendAudit")
	defer endSpan()

	from := actor.Of(ctx)

	encodedFrom, err := encodeAuditPayload(record.From)
	if err != nil {
		return err
	}

	encodedTo, err := encodeAuditPayload(record.To)
	if err != nil {
		return err
	}

	if _, execErr := tx.ExecContext(ctx, `
		INSERT INTO audit_log (ref, entity_kind, entity_ref, action, actor_kind,
			actor_ref, from_json, to_json, at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		uuid.New(),
		record.Kind,
		nullString(record.Ref),
		record.Action,
		from.Kind,
		nullString(from.Ref),
		encodedFrom,
		encodedTo,
		time.Now().UTC().Format(constant.TimestampLayout),
	); execErr != nil {
		return fmt.Errorf("append audit: %w", execErr)
	}

	return nil
}

func entryCreatedRecord(e entity.Entry, id int64, ref string) auditRecord {
	return auditRecord{
		Kind:   constant.AuditEntityEntry,
		ID:     id,
		Ref:    ref,
		Action: constant.AuditActionCreate,
		To: entity.EntryCreated{
			OccurredOn: e.OccurredOn.Format(constant.DateLayout),
			Currency:   e.Currency,
			Source:     e.Source,
			Postings:   len(e.Postings),
		},
	}
}

func recurringCreatedRecord(rule entity.Recurring) auditRecord {
	return auditRecord{
		Kind:   constant.AuditEntityRecurring,
		ID:     rule.ID,
		Ref:    rule.Ref,
		Action: constant.AuditActionCreate,
		To: entity.RecurringChanged{
			Cadence:   rule.Cadence,
			Amount:    rule.AmountMinor,
			Currency:  rule.Currency,
			State:     rule.State,
			NextDueOn: rule.NextDueOn.Format(constant.DateLayout),
		},
	}
}
