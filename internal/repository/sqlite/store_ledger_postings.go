package sqlite

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func (s *Store) postingsByEntryID(ctx context.Context, entryRef string) ([]entity.Posting, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.postingsByEntryID")
	defer endSpan()

	rows, err := s.db.QueryContext(ctx, `
		SELECT p.account_ref, p.amount_minor, p.base_amount_minor,
		       p.fx_rate, p.fx_rate_date, p.fx_source
		FROM postings p
		JOIN accounts a ON a.ref = p.account_ref
		WHERE p.entry_ref = ? ORDER BY p.id`, entryRef)
	if err != nil {
		return nil, fmt.Errorf("select postings: %w", err)
	}

	defer func() { _ = rows.Close() }()

	var postings []entity.Posting

	for rows.Next() {
		var (
			p       entity.Posting
			rateDay sql.NullString
		)
		if err := rows.Scan(&p.AccountRef, &p.AmountMinor, &p.BaseAmountMinor,
			&p.FXRate, &rateDay, &p.FXSource); err != nil {
			return nil, fmt.Errorf("scan posting: %w", err)
		}

		p.FXRateDate = rateDay.String
		postings = append(postings, p)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate postings: %w", err)
	}

	return postings, nil
}

func insertPostings(
	ctx context.Context,
	tx *sql.Tx,
	entryRef string,
	occurredOn string,
	postings []entity.Posting,
) error {
	if len(postings) == 0 {
		return nil
	}

	var statement strings.Builder

	statement.WriteString(`INSERT INTO postings
		(ref, entry_ref, account_ref, amount_minor, base_amount_minor,
		 fx_rate, fx_rate_date, fx_source) VALUES `)

	args := make([]any, 0, len(postings)*postingColumns)

	for index, p := range postings {
		if index > 0 {
			statement.WriteString(`, `)
		}

		statement.WriteString(`(?, ?, ?, ?, ?, ?, ?, ?)`)

		args = append(args,
			uuid.New(), entryRef, p.AccountRef,
			p.AmountMinor, p.BaseAmountMinor,
			orDefault(p.FXRate, "1"), nullString(p.FXRateDate),
			orDefault(p.FXSource, constant.FXSourceIdentity))
	}

	if _, err := tx.ExecContext(ctx, statement.String(), args...); err != nil {
		return fmt.Errorf("insert postings: %w", err)
	}

	return updateBalances(ctx, tx, entryRef, occurredOn, postings)
}

func insertEntryRow(
	ctx context.Context,
	tx *sql.Tx,
	e entity.Entry,
	ref string,
	createdAt time.Time,
) (int64, error) {
	res, err := tx.ExecContext(ctx, `
		INSERT INTO entries
			(ref, occurred_on, payee_ref, note, currency, source, recurring_rule_ref,
			 idempotency_key, reversal_of_ref, reversed_at, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
		ref,
		e.OccurredOn.Format(constant.DateLayout),
		nullString(e.PayeeRef),
		nullString(e.Note),
		e.Currency,
		e.Source,
		nullString(e.RecurringRuleRef),
		nullString(e.IdempotencyKey),
		nullString(e.ReversalOfRef),
		createdAt.Format(constant.TimestampLayout),
	)
	if err != nil {
		return 0, fmt.Errorf("insert entry: %w", uniqueViolation(err))
	}

	id, err := res.LastInsertId()
	if err != nil {
		return 0, fmt.Errorf("entry id: %w", err)
	}

	if err := insertPostings(ctx, tx, ref,
		e.OccurredOn.Format(constant.DateLayout), e.Postings); err != nil {
		return 0, err
	}

	return id, nil
}
