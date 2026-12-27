package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func (s *Store) AmendEntry(
	ctx context.Context,
	ref string,
	occurredOn time.Time,
	note string,
	payeeRef *string,
) (entity.Entry, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.AmendEntry")
	defer endSpan()

	original, found, err := s.EntryByRef(ctx, ref)
	if err != nil {
		return entity.Entry{}, false, err
	}

	if !found {
		return entity.Entry{}, false, nil
	}

	err = s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		day, statement, args := amendStatement(payeeRef, occurredOn, note, original.Ref)

		res, execErr := tx.ExecContext(ctx, statement, args...)
		if execErr != nil {
			return fmt.Errorf("amend entry: %w", execErr)
		}

		affected, rowsErr := res.RowsAffected()
		if rowsErr != nil {
			return fmt.Errorf("amend rows: %w", rowsErr)
		}

		if affected == 0 {
			return fmt.Errorf("%w: entry %s is reversed", entity.ErrInvalidState, ref)
		}

		return appendAudit(ctx, tx, auditRecord{
			Kind:   constant.AuditEntityEntry,
			ID:     original.ID,
			Ref:    original.Ref,
			Action: constant.AuditActionUpdate,
			From: entity.EntryDetails{
				OccurredOn: original.OccurredOn.Format(constant.DateLayout),
				Note:       original.Note,
				PayeeRef:   original.PayeeRef,
			},
			To: entity.EntryDetails{
				OccurredOn: day,
				Note:       note,
				PayeeRef:   payeeOf(original.PayeeRef, payeeRef),
			},
		})
	})
	if err != nil {
		return entity.Entry{}, false, err
	}

	updated, found, err := s.EntryByRef(ctx, ref)

	return updated, found, err
}

func (s *Store) ReconcileEntries(
	ctx context.Context,
	refs []string,
	reconciled bool,
	at time.Time,
) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ReconcileEntries")
	defer endSpan()

	action := constant.AuditActionUnreconcile
	stamp := sql.NullString{}

	if reconciled {
		action = constant.AuditActionReconcile
		stamp = sql.NullString{String: at.Format(constant.TimestampLayout), Valid: true}
	}

	changed := 0

	err := s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		for _, ref := range refs {
			moved, tickErr := tickEntry(ctx, tx, ref, reconciled, stamp, action)
			if tickErr != nil {
				return tickErr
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

func (s *Store) SetEntryReconciled(
	ctx context.Context,
	ref string,
	reconciled bool,
	at time.Time,
) (entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.SetEntryReconciled")
	defer endSpan()

	entry, found, err := s.EntryByRef(ctx, ref)
	if err != nil {
		return entity.Entry{}, err
	}

	if !found {
		return entity.Entry{}, fmt.Errorf("%w: entry %s", entity.ErrNotFound, ref)
	}

	if reconciled && (entry.ReversedAt != nil || entry.ReversalOfRef != "") {
		return entity.Entry{}, pairReconciledError(ref)
	}

	action := constant.AuditActionUnreconcile
	stamp := sql.NullString{}

	if reconciled {
		action = constant.AuditActionReconcile
		stamp = sql.NullString{String: at.Format(constant.TimestampLayout), Valid: true}
	}

	err = s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		if _, execErr := tx.ExecContext(ctx,
			`UPDATE entries SET reconciled_at = ? WHERE ref = ?`, stamp, ref,
		); execErr != nil {
			return fmt.Errorf("reconcile entry %q: %w", ref, execErr)
		}

		return appendAudit(ctx, tx, auditRecord{
			Kind:   constant.AuditEntityEntry,
			ID:     entry.ID,
			Ref:    entry.Ref,
			Action: action,
			To:     entity.EntryReconciled{Reconciled: reconciled},
		})
	})
	if err != nil {
		return entity.Entry{}, err
	}

	if reconciled {
		day := at
		entry.ReconciledAt = &day
	} else {
		entry.ReconciledAt = nil
	}

	return entry, nil
}

func (s *Store) ReverseEntry(
	ctx context.Context,
	ref, reason string,
	at time.Time,
) (entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ReverseEntry")
	defer endSpan()

	original, found, err := s.EntryByRef(ctx, ref)
	if err != nil {
		return entity.Entry{}, err
	}

	if !found {
		return entity.Entry{}, fmt.Errorf("%w: entry %s", entity.ErrNotFound, ref)
	}

	reversal, err := reversalOf(original, reason, at)
	if err != nil {
		return entity.Entry{}, err
	}

	root, restoresRoot, err := s.reversalRestorationTarget(ctx, original)
	if err != nil {
		return entity.Entry{}, err
	}

	var restored *entity.Entry
	if restoresRoot {
		restored = &root
	}

	err = s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		return applyReverseEntry(ctx, tx, original, reversal, restored, reason, at)
	})
	if err != nil {
		return entity.Entry{}, err
	}

	return s.reversalByReversalOfRef(ctx, original.Ref)
}

func (s *Store) reversalRestorationTarget(
	ctx context.Context,
	original entity.Entry,
) (entity.Entry, bool, error) {
	if original.ReversalOfRef == "" {
		return entity.Entry{}, false, nil
	}

	root, found, err := s.EntryByRef(ctx, original.ReversalOfRef)
	if err != nil {
		return entity.Entry{}, false, err
	}

	if !found {
		return entity.Entry{}, false, fmt.Errorf(
			"%w: entry %s", entity.ErrNotFound, original.ReversalOfRef,
		)
	}

	if root.ReversedAt == nil {
		return entity.Entry{}, false, fmt.Errorf(
			"%w: entry %s is the reversal of %s, and %s is not reversed",
			entity.ErrInvalidState, original.Ref, root.Ref, root.Ref,
		)
	}

	return root, true, nil
}

func applyReverseEntry(
	ctx context.Context,
	tx *sql.Tx,
	original, reversal entity.Entry,
	restored *entity.Entry,
	reason string,
	at time.Time,
) error {
	affected, err := markReversed(ctx, tx, original.Ref, at)
	if err != nil {
		return err
	}

	if affected == 0 {
		return fmt.Errorf("%w: entry %s is already reversed", entity.ErrInvalidState, original.Ref)
	}

	mirrorRef, err := insertReversalWithRef(ctx, tx, reversal, reason)
	if err != nil {
		return err
	}

	if restored != nil {
		return restoreReversedRoot(ctx, tx, restored, original.Ref, mirrorRef, reason)
	}

	return nil
}

func restoreReversedRoot(
	ctx context.Context,
	tx *sql.Tx,
	restored *entity.Entry,
	reversedFromRef, mirrorRef, reason string,
) error {
	if _, err := tx.ExecContext(ctx, `
		UPDATE entries SET reversed_at = NULL WHERE ref = ?`,
		restored.Ref); err != nil {
		return fmt.Errorf("restore entry: %w", err)
	}

	return appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityEntry,
		ID:     restored.ID,
		Ref:    restored.Ref,
		Action: constant.AuditActionUpdate,
		To: entity.EntryRestored{
			RestoredFromRef:  reversedFromRef,
			ReversalEntryRef: mirrorRef,
			Reason:           reason,
		},
	})
}

func markReversed(
	ctx context.Context,
	tx *sql.Tx,
	ref string,
	at time.Time,
) (int64, error) {
	res, err := tx.ExecContext(ctx, `
		UPDATE entries SET reversed_at = ?
		WHERE ref = ? AND reversed_at IS NULL`,
		at.Format(constant.TimestampLayout), ref)
	if err != nil {
		return 0, fmt.Errorf("mark reversed: %w", err)
	}

	affected, err := res.RowsAffected()
	if err != nil {
		return 0, fmt.Errorf("reverse rows: %w", err)
	}

	return affected, nil
}

func insertReversal(ctx context.Context, tx *sql.Tx, reversal entity.Entry, reason string) error {
	_, err := insertReversalWithRef(ctx, tx, reversal, reason)

	return err
}

func insertReversalWithRef(
	ctx context.Context,
	tx *sql.Tx,
	reversal entity.Entry,
	reason string,
) (string, error) {
	if err := entity.CheckZeroSum(reversal.Postings); err != nil {
		return "", err
	}

	reversalRef := uuid.New()

	res, err := tx.ExecContext(ctx, `
		INSERT INTO entries
			(ref, occurred_on, payee_ref, note, currency, source, recurring_rule_ref,
			 idempotency_key, reversal_of_ref, reversed_at, created_at)
		VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, NULL, ?)`,
		reversalRef,
		reversal.OccurredOn.Format(constant.DateLayout),
		nullString(reversal.PayeeRef),
		nullString(reversal.Note),
		reversal.Currency,
		reversal.Source,
		nullString(reversal.ReversalOfRef),
		reversal.CreatedAt.Format(constant.TimestampLayout),
	)
	if err != nil {
		return "", fmt.Errorf("insert reversal: %w", err)
	}

	reversalID, err := res.LastInsertId()
	if err != nil {
		return "", fmt.Errorf("reversal id: %w", err)
	}

	if err := insertPostings(ctx, tx, reversalRef, reversal.Postings); err != nil {
		return "", err
	}

	if err := appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityEntry,
		ID:     reversalID,
		Ref:    reversalRef,
		Action: constant.AuditActionReverse,
		To: entity.EntryReversed{
			ReversalOfRef:    reversal.ReversalOfRef,
			ReversalEntryRef: reversalRef,
			Reason:           reason,
		},
	}); err != nil {
		return "", err
	}

	return reversalRef, nil
}

func (s *Store) reversalByReversalOfRef(ctx context.Context, originalRef string) (entity.Entry, error) {
	entry, err := s.scanEntry(ctx, s.db.QueryRowContext(ctx, `
		SELECT id, ref, occurred_on, payee_ref, note, currency, source, idempotency_key,
		       reversal_of_ref, reversed_at, reconciled_at, created_at, recurring_rule_ref,
		       (SELECT r.ref FROM entries r WHERE r.reversal_of_ref = entries.ref
		          AND r.reversed_at IS NULL ORDER BY r.id DESC LIMIT 1) AS reversed_by_ref
		FROM entries WHERE reversal_of_ref = ? ORDER BY id DESC LIMIT 1`, originalRef))
	if err != nil {
		return entity.Entry{}, fmt.Errorf("select reversal: %w", err)
	}

	if entry.Postings, err = s.postingsByEntryID(ctx, entry.Ref); err != nil {
		return entity.Entry{}, err
	}

	return entry, nil
}

func reversalOf(original entity.Entry, reason string, at time.Time) (entity.Entry, error) {
	if err := entity.CheckZeroSum(original.Postings); err != nil {
		return entity.Entry{}, err
	}

	reversal := entity.Entry{
		OccurredOn:    original.OccurredOn,
		PayeeRef:      original.PayeeRef,
		Note:          reason,
		Currency:      original.Currency,
		Source:        constant.EntrySourceAdjustment,
		ReversalOfRef: original.Ref,
		CreatedAt:     at,
	}

	for index, posting := range original.Postings {
		amount, err := entity.NegateMinor(posting.AmountMinor)
		if err != nil {
			return entity.Entry{}, fmt.Errorf("%w: posting %d cannot be reversed: %w",
				entity.ErrInvalidPostings, index, err)
		}

		baseAmount, err := entity.NegateMinor(posting.BaseAmountMinor)
		if err != nil {
			return entity.Entry{}, fmt.Errorf("%w: posting %d cannot be reversed: %w",
				entity.ErrInvalidPostings, index, err)
		}

		posting.AmountMinor = amount
		posting.BaseAmountMinor = baseAmount
		reversal.Postings = append(reversal.Postings, posting)
	}

	if err := entity.CheckZeroSum(reversal.Postings); err != nil {
		return entity.Entry{}, err
	}

	return reversal, nil
}

func (s *Store) ReplaceEntry(
	ctx context.Context,
	ref string,
	replacement entity.Entry,
	reason string,
	at time.Time,
) (entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ReplaceEntry")
	defer endSpan()

	original, err := s.replacementTarget(ctx, ref, replacement)
	if err != nil {
		return entity.Entry{}, err
	}

	// the mirror is the same transaction negated, so it carries the entry's own note: `corrected
	// <ref>` in a note column is machine text where a reader expects words. The reason is journaled.
	reversal, err := reversalOf(original, original.Note, at)
	if err != nil {
		return entity.Entry{}, err
	}

	replacement.Ref = uuid.New()
	replacement.Source = constant.EntrySourceAdjustment
	replacement.CreatedAt = at

	err = s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		return writeReplacement(ctx, tx, original, replacement, reversal, reason, at)
	})
	if err != nil {
		return entity.Entry{}, err
	}

	return s.requiredEntry(ctx, replacement.Ref)
}

func (s *Store) replacementTarget(
	ctx context.Context,
	ref string,
	replacement entity.Entry,
) (entity.Entry, error) {
	original, found, err := s.EntryByRef(ctx, ref)
	if err != nil {
		return entity.Entry{}, err
	}

	if !found {
		return entity.Entry{}, fmt.Errorf("%w: entry %s", entity.ErrNotFound, ref)
	}

	if original.ReversedAt != nil {
		return entity.Entry{}, fmt.Errorf("%w: entry %s is reversed", entity.ErrInvalidState, ref)
	}

	if zeroErr := entity.CheckZeroSum(replacement.Postings); zeroErr != nil {
		return entity.Entry{}, zeroErr
	}

	return original, nil
}

func writeReplacement(
	ctx context.Context,
	tx *sql.Tx,
	original, replacement, reversal entity.Entry,
	reason string,
	at time.Time,
) error {
	res, err := tx.ExecContext(ctx, `
		UPDATE entries SET reversed_at = ?
		WHERE ref = ? AND reversed_at IS NULL`,
		at.Format(constant.TimestampLayout), original.Ref)
	if err != nil {
		return fmt.Errorf("mark reversed: %w", err)
	}

	affected, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("replace rows: %w", err)
	}

	if affected == 0 {
		return fmt.Errorf("%w: entry %s is already reversed", entity.ErrInvalidState, original.Ref)
	}

	if revErr := insertReversal(ctx, tx, reversal, reason); revErr != nil {
		return revErr
	}

	if linkErr := moveRecurringLink(ctx, tx, original, replacement); linkErr != nil {
		return linkErr
	}

	id, err := insertEntryRow(ctx, tx, replacement, replacement.Ref, at)
	if err != nil {
		return err
	}

	if untickErr := untickReplaced(ctx, tx, original); untickErr != nil {
		return untickErr
	}

	if repointErr := repointCapture(ctx, tx, original.Ref, replacement.Ref); repointErr != nil {
		return repointErr
	}

	return appendAudit(ctx, tx, entryCreatedRecord(replacement, id, replacement.Ref))
}

func moveRecurringLink(
	ctx context.Context,
	tx *sql.Tx,
	original, replacement entity.Entry,
) error {
	if original.RecurringRuleRef == "" || replacement.RecurringRuleRef == "" {
		return nil
	}

	if _, err := tx.ExecContext(ctx,
		`UPDATE entries SET recurring_rule_ref = NULL WHERE ref = ?`, original.Ref); err != nil {
		return fmt.Errorf("release the schedule on %q: %w", original.Ref, err)
	}

	return nil
}

func untickReplaced(ctx context.Context, tx *sql.Tx, original entity.Entry) error {
	if original.ReconciledAt == nil {
		return nil
	}

	if _, err := tx.ExecContext(ctx,
		`UPDATE entries SET reconciled_at = NULL WHERE ref = ?`, original.Ref); err != nil {
		return fmt.Errorf("untick entry %q: %w", original.Ref, err)
	}

	return appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityEntry,
		ID:     original.ID,
		Ref:    original.Ref,
		Action: constant.AuditActionUnreconcile,
		To:     entity.EntryReconciled{Reconciled: false},
	})
}

func repointCapture(ctx context.Context, tx *sql.Tx, from, to string) error {
	var (
		id  int64
		ref string
	)

	scanErr := tx.QueryRowContext(ctx,
		`SELECT id, ref FROM captures WHERE resolved_entry_ref = ?`, from).Scan(&id, &ref)
	if errors.Is(scanErr, sql.ErrNoRows) {
		return nil
	}

	if scanErr != nil {
		return fmt.Errorf("read resolved capture: %w", scanErr)
	}

	if _, err := tx.ExecContext(ctx,
		`UPDATE captures SET resolved_entry_ref = ? WHERE ref = ?`, to, ref); err != nil {
		return fmt.Errorf("repoint capture %q: %w", ref, err)
	}

	return appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityCapture,
		ID:     id,
		Ref:    ref,
		Action: constant.AuditActionUpdate,
		To:     entity.CaptureChanged{ResolvedEntryRef: to},
	})
}

func amendStatement(
	payeeRef *string,
	occurredOn time.Time,
	note, ref string,
) (string, string, []any) {
	day := occurredOn.Format(constant.DateLayout)

	if payeeRef == nil {
		return day,
			`UPDATE entries SET occurred_on = ?, note = ? WHERE ref = ? AND reversed_at IS NULL`,
			[]any{day, nullString(note), ref}
	}

	return day,
		`UPDATE entries SET occurred_on = ?, note = ?, payee_ref = ?
			WHERE ref = ? AND reversed_at IS NULL`,
		[]any{day, nullString(note), nullString(*payeeRef), ref}
}

func payeeOf(current string, patch *string) string {
	if patch == nil {
		return current
	}

	return *patch
}
