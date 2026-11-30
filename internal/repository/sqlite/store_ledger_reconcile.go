package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func tickEntry(
	ctx context.Context,
	tx *sql.Tx,
	ref string,
	reconciled bool,
	stamp sql.NullString,
	action string,
) (bool, error) {
	var (
		id         int64
		was        sql.NullString
		reversedAt sql.NullString
		reversalOf sql.NullString
	)

	scanErr := tx.QueryRowContext(ctx,
		`SELECT id, reconciled_at, reversed_at, reversal_of_ref FROM entries WHERE ref = ?`,
		ref,
	).Scan(&id, &was, &reversedAt, &reversalOf)
	if errors.Is(scanErr, sql.ErrNoRows) {
		return false, fmt.Errorf("%w: entry %s", entity.ErrNotFound, ref)
	}

	if scanErr != nil {
		return false, fmt.Errorf("read entry %q: %w", ref, scanErr)
	}

	if reconciled && (reversedAt.Valid || reversalOf.String != "") {
		return false, pairReconciledError(ref)
	}

	if was.Valid == reconciled {
		return false, nil
	}

	if _, execErr := tx.ExecContext(ctx,
		`UPDATE entries SET reconciled_at = ? WHERE ref = ?`, stamp, ref,
	); execErr != nil {
		return false, fmt.Errorf("reconcile entry %q: %w", ref, execErr)
	}

	if auditErr := appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityEntry,
		ID:     id,
		Ref:    ref,
		Action: action,
		To:     entity.EntryReconciled{Reconciled: reconciled},
	}); auditErr != nil {
		return false, auditErr
	}

	return true, nil
}

func pairReconciledError(ref string) error {
	return fmt.Errorf(
		"%w: entry %s is part of a reversal pair, counted on neither side",
		entity.ErrInvalidState, ref,
	)
}
