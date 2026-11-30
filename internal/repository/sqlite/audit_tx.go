package sqlite

import (
	"context"
	"database/sql"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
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
	span string,
	change func(context.Context, *sql.Tx) (auditRecord, error),
) error {
	ctx, endSpan := telemetry.StartSpan(ctx, span)
	defer endSpan()

	return store.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		record, changeErr := change(ctx, tx)
		if changeErr != nil {
			return changeErr
		}

		return appendAudit(ctx, tx, record)
	})
}
