package sqlite

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type mergeStep struct {
	statement string
	args      []any
}

// MergeAccounts folds one account into another without touching history: every place that reads an
// account ref *for the next write* — payee defaults, rule targets, recurring plans, a draft import
// row, a child account — is repointed, and the source is archived. Postings keep their own ref, so
// the ledger reads exactly as it did before the merge.
func (s *Store) MergeAccounts(ctx context.Context, from, into entity.Account) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.MergeAccounts")
	defer endSpan()

	moved := 0

	err := withAudit(ctx, s, func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
		steps := []mergeStep{
			{
				`UPDATE payees SET default_account_ref = ? WHERE default_account_ref = ?`,
				[]any{into.Ref, from.Ref},
			},
			{
				`UPDATE payees SET default_category_ref = ? WHERE default_category_ref = ?`,
				[]any{into.Ref, from.Ref},
			},
			{
				`UPDATE categorization_rules SET account_ref = ? WHERE account_ref = ?`,
				[]any{into.Ref, from.Ref},
			},
			{
				`UPDATE recurring_rules SET account_ref = ? WHERE account_ref = ?`,
				[]any{into.Ref, from.Ref},
			},
			{
				`UPDATE recurring_rules SET category_ref = ? WHERE category_ref = ?`,
				[]any{into.Ref, from.Ref},
			},
			{
				`UPDATE accounts SET parent_ref = ? WHERE parent_ref = ?`,
				[]any{into.Ref, from.Ref},
			},
			{
				`UPDATE import_rows SET account_ref = ? WHERE account_ref = ?
				AND batch_ref IN (SELECT ref FROM import_batches WHERE status = ?)`,
				[]any{into.Ref, from.Ref, constant.ImportStatusDraft},
			},
			{
				`UPDATE import_rows SET category_ref = ? WHERE category_ref = ?
				AND batch_ref IN (SELECT ref FROM import_batches WHERE status = ?)`,
				[]any{into.Ref, from.Ref, constant.ImportStatusDraft},
			},
		}

		count, execErr := runMerge(ctx, tx, steps)
		if execErr != nil {
			return auditRecord{}, execErr
		}

		moved = count

		return auditRecord{}, closeMergedAccount(ctx, tx, from, into)
	})
	if err != nil {
		return 0, err
	}

	return moved, nil
}

// MergePayees is the same rule for a merchant: the plans and drafts that would read it next point at
// the survivor, the entries already written keep the ref they were written with, and the source is
// archived.
func (s *Store) MergePayees(
	ctx context.Context,
	from, into entity.Payee,
	relabelEntries bool,
) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.MergePayees")
	defer endSpan()

	moved := 0

	err := withAudit(ctx, s, func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
		steps := []mergeStep{
			{
				`UPDATE recurring_rules SET payee_ref = ? WHERE payee_ref = ?`,
				[]any{into.Ref, from.Ref},
			},
			{
				`UPDATE import_rows SET payee_ref = ? WHERE payee_ref = ?
				AND batch_ref IN (SELECT ref FROM import_batches WHERE status = ?)`,
				[]any{into.Ref, from.Ref, constant.ImportStatusDraft},
			},
		}

		if relabelEntries {
			steps = append(steps, mergeStep{
				`UPDATE entries SET payee_ref = ? WHERE payee_ref = ?`,
				[]any{into.Ref, from.Ref},
			})
		}

		count, execErr := runMerge(ctx, tx, steps)
		if execErr != nil {
			return auditRecord{}, execErr
		}

		moved = count

		if _, execErr := tx.ExecContext(ctx,
			`UPDATE payees SET archived_at = ? WHERE ref = ?`, mergeStamp(), from.Ref,
		); execErr != nil {
			return auditRecord{}, fmt.Errorf("archive payee %q: %w", from.Ref, execErr)
		}

		return auditRecord{}, appendMerge(
			ctx, tx, constant.AuditEntityPayee, from.ID, from.Ref, into.Ref, moved)
	})
	if err != nil {
		return 0, err
	}

	return moved, nil
}

func runMerge(ctx context.Context, tx *sql.Tx, steps []mergeStep) (int, error) {
	moved := 0

	for _, step := range steps {
		res, err := tx.ExecContext(ctx, step.statement, step.args...)
		if err != nil {
			return 0, fmt.Errorf("merge: %w", err)
		}

		affected, err := res.RowsAffected()
		if err != nil {
			return 0, fmt.Errorf("merge rows: %w", err)
		}

		moved += int(affected)
	}

	return moved, nil
}

func closeMergedAccount(
	ctx context.Context,
	tx *sql.Tx,
	from, into entity.Account,
) error {
	if _, err := tx.ExecContext(ctx,
		`UPDATE accounts SET archived_at = ? WHERE ref = ?`, mergeStamp(), from.Ref,
	); err != nil {
		return fmt.Errorf("archive account %q: %w", from.Ref, err)
	}

	return appendMerge(ctx, tx, constant.AuditEntityAccount, from.ID, from.Ref, into.Ref, 0)
}

func appendMerge(
	ctx context.Context,
	tx *sql.Tx,
	kind string,
	id int64,
	ref, intoRef string,
	moved int,
) error {
	return appendAudit(ctx, tx, auditRecord{
		Kind:   kind,
		ID:     id,
		Ref:    ref,
		Action: constant.AuditActionMerge,
		To:     entity.Merged{IntoRef: intoRef, Rows: moved},
	})
}

func mergeStamp() string {
	return time.Now().UTC().Format(constant.TimestampLayout)
}
