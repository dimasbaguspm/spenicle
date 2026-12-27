package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func (s *Store) ReclassifyEntries(
	ctx context.Context,
	refs []string,
	categoryRef string,
) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ReclassifyEntries")
	defer endSpan()

	changed := 0

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		seen := make(map[string]bool, len(refs))

		for _, ref := range refs {
			if seen[ref] {
				continue
			}

			seen[ref] = true

			moved, err := reclassifyEntry(ctx, tx, ref, categoryRef)
			if err != nil {
				return err
			}

			if moved {
				changed++
			}
		}

		return nil
	})
	if err != nil {
		return 0, err
	}

	return changed, nil
}

func reclassifyEntry(
	ctx context.Context,
	tx *sql.Tx,
	ref, categoryRef string,
) (bool, error) {
	var (
		id            int64
		reversedRaw   sql.NullString
		reversalOfRaw sql.NullString
	)

	readErr := tx.QueryRowContext(ctx, `
		SELECT id, reversed_at, reversal_of_ref FROM entries WHERE ref = ?`, ref,
	).Scan(&id, &reversedRaw, &reversalOfRaw)
	if errors.Is(readErr, sql.ErrNoRows) {
		return false, fmt.Errorf("%w: entry %s", entity.ErrNotFound, ref)
	}

	if readErr != nil {
		return false, fmt.Errorf("load entry %q: %w", ref, readErr)
	}

	if reversedRaw.Valid || reversalOfRaw.Valid {
		return false, fmt.Errorf("%w: entry %s belongs to a reversal pair", entity.ErrInvalidState, ref)
	}

	res, execErr := tx.ExecContext(ctx, `
		UPDATE postings SET account_ref = ?
		WHERE entry_ref = ? AND account_ref <> ?
		  AND account_ref IN (
		    SELECT ref FROM accounts WHERE kind IN ('expense', 'income')
		  )`,
		categoryRef, ref, categoryRef)
	if execErr != nil {
		return false, fmt.Errorf("reclassify entry %q: %w", ref, execErr)
	}

	affected, rowsErr := res.RowsAffected()
	if rowsErr != nil {
		return false, fmt.Errorf("reclassify rows: %w", rowsErr)
	}

	if affected == 0 {
		return false, nil
	}

	if auditErr := appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityEntry,
		ID:     id,
		Ref:    ref,
		Action: constant.AuditActionUpdate,
		To:     entity.EntryReclassified{CategoryRef: categoryRef},
	}); auditErr != nil {
		return false, auditErr
	}

	return true, nil
}
