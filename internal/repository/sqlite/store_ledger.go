package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const entryColumns = `id, ref, occurred_on, payee_ref, note, currency, source, idempotency_key,
	reversal_of_ref, reversed_at, reconciled_at, created_at, recurring_rule_ref,
	(SELECT r.ref FROM entries r WHERE r.reversal_of_ref = entries.ref) AS reversed_by_ref`

const entryAccountSubquery = `SELECT p.entry_ref FROM postings p WHERE p.account_ref`

const payeeSubquery = `SELECT ref FROM payees WHERE ref`

const postingColumns = 10

func (s *Store) InsertEntry(ctx context.Context, e entity.Entry) (entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.InsertEntry")
	defer endSpan()

	if err := entity.CheckZeroSum(e.Postings); err != nil {
		return entity.Entry{}, err
	}

	createdAt := e.CreatedAt
	if createdAt.IsZero() {
		createdAt = time.Now().UTC()
	}

	var entryID int64

	entryRef := uuid.New()

	err := withAudit(ctx, s, func(ctx context.Context, tx *sql.Tx) (auditRecord, error) {
		id, insErr := insertEntryRow(ctx, tx, e, entryRef, createdAt)
		if insErr != nil {
			return auditRecord{}, insErr
		}

		entryID = id

		return entryCreatedRecord(e, entryID, entryRef), nil
	})
	if err != nil {
		return entity.Entry{}, err
	}

	e.ID = entryID
	e.Ref = entryRef
	e.CreatedAt = createdAt

	return e, nil
}

func (s *Store) EntryByIdempotencyKey(ctx context.Context, clientID string) (entity.Entry, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.EntryByIdempotencyKey")
	defer endSpan()

	if clientID == "" {
		return entity.Entry{}, false, nil
	}

	var (
		e          entity.Entry
		occurred   string
		payeeRef   sql.NullString
		note       sql.NullString
		createdRaw string
	)

	err := s.db.QueryRowContext(ctx, `
		SELECT id, ref, occurred_on, payee_ref, note, currency, source, created_at
		FROM entries WHERE idempotency_key = ?`, clientID).
		Scan(&e.ID, &e.Ref, &occurred, &payeeRef, &note, &e.Currency, &e.Source, &createdRaw)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.Entry{}, false, nil
	}

	if err != nil {
		return entity.Entry{}, false, fmt.Errorf("select entry: %w", err)
	}

	e.IdempotencyKey = clientID
	if e.OccurredOn, err = time.Parse(constant.DateLayout, occurred); err != nil {
		return entity.Entry{}, false, fmt.Errorf("occurred_on %q: %w", occurred, err)
	}

	if e.CreatedAt, err = time.Parse(time.RFC3339, createdRaw); err != nil {
		return entity.Entry{}, false, fmt.Errorf("created_at %q: %w", createdRaw, err)
	}

	e.PayeeRef = payeeRef.String
	e.Note = note.String

	postings, err := s.postingsByEntryID(ctx, e.Ref)
	if err != nil {
		return entity.Entry{}, false, err
	}

	e.Postings = postings

	return e, true, nil
}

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

func updateBalances(
	ctx context.Context,
	tx *sql.Tx,
	entryRef string,
	occurredOn string,
	postings []entity.Posting,
) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.updateBalances")
	defer endSpan()

	deltas := make(map[string]int64, len(postings))
	accounts := make([]string, 0, len(postings))

	for _, posting := range postings {
		if _, seen := deltas[posting.AccountRef]; !seen {
			accounts = append(accounts, posting.AccountRef)
		}

		deltas[posting.AccountRef] += posting.BaseAmountMinor
	}

	for _, accountRef := range accounts {
		if err := applyAccountBalance(
			ctx, tx, accountRef, entryRef, occurredOn, deltas[accountRef],
		); err != nil {
			return err
		}
	}

	return nil
}

func applyAccountBalance(
	ctx context.Context,
	tx *sql.Tx,
	accountRef, entryRef, occurredOn string,
	delta int64,
) error {
	var (
		dirty   bool
		through sql.NullString
	)

	if err := tx.QueryRowContext(ctx,
		`SELECT balance_dirty, balance_through_on FROM accounts WHERE ref = ?`,
		accountRef).Scan(&dirty, &through); err != nil {
		return fmt.Errorf("select account balance: %w", err)
	}

	if dirty {
		return rebuildRunningBalancesInTx(ctx, tx, accountRef)
	}

	if _, err := tx.ExecContext(ctx, `
		UPDATE accounts SET
			balance_minor = balance_minor + ?,
			balance_through_on = CASE
				WHEN balance_through_on IS NULL OR balance_through_on < ? THEN ?
				ELSE balance_through_on
			END
		WHERE ref = ?`, delta, occurredOn, occurredOn, accountRef); err != nil {
		return fmt.Errorf("apply account balance: %w", err)
	}

	return shiftRunningBalances(ctx, tx, accountRef, entryRef, occurredOn, delta)
}

func shiftRunningBalances(
	ctx context.Context,
	tx *sql.Tx,
	accountRef, entryRef string,
	occurredOn string,
	delta int64,
) error {
	var entryID int64

	if err := tx.QueryRowContext(ctx,
		`SELECT id FROM entries WHERE ref = ?`, entryRef).Scan(&entryID); err != nil {
		return fmt.Errorf("entry id: %w", err)
	}

	var prior int64

	err := tx.QueryRowContext(ctx, `
		SELECT COALESCE((
			SELECT rb.balance_minor FROM entry_balances rb
			JOIN entries e ON e.ref = rb.entry_ref
			WHERE rb.account_ref = ? AND
			      (e.occurred_on < ? OR (e.occurred_on = ? AND e.id < ?))
			ORDER BY e.occurred_on DESC, e.id DESC LIMIT 1
		), 0)`, accountRef, occurredOn, occurredOn, entryID).Scan(&prior)
	if err != nil {
		return fmt.Errorf("prior running balance: %w", err)
	}

	_, err = tx.ExecContext(ctx, `
		UPDATE entry_balances SET balance_minor = balance_minor + ?
		WHERE account_ref = ? AND ref IN (
			SELECT rb.ref FROM entry_balances rb
			JOIN entries e ON e.ref = rb.entry_ref
			WHERE rb.account_ref = ? AND
			      (e.occurred_on > ? OR (e.occurred_on = ? AND e.id > ?))
		)
	`, delta, accountRef, accountRef, occurredOn, occurredOn, entryID)
	if err != nil {
		return fmt.Errorf("shift running balances: %w", err)
	}

	_, err = tx.ExecContext(ctx, `
		INSERT INTO entry_balances
			(ref, account_ref, entry_ref, occurred_on, balance_minor)
		VALUES (?, ?, ?, ?, ?)`,
		uuid.New(), accountRef, entryRef, occurredOn, prior+delta)
	if err != nil {
		return fmt.Errorf("insert running balance: %w", err)
	}

	return nil
}

func (s *Store) EntryByRef(ctx context.Context, ref string) (entity.Entry, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.EntryByRef")
	defer endSpan()

	entry, err := s.scanEntry(ctx, s.db.QueryRowContext(ctx, `
		SELECT id, ref, occurred_on, payee_ref, note, currency, source, idempotency_key,
		       reversal_of_ref, reversed_at, reconciled_at, created_at, recurring_rule_ref,
		       (SELECT r.ref FROM entries r WHERE r.reversal_of_ref = entries.ref) AS reversed_by_ref
		FROM entries WHERE ref = ?`, ref))
	if errors.Is(err, sql.ErrNoRows) {
		return entity.Entry{}, false, nil
	}

	if err != nil {
		return entity.Entry{}, false, err
	}

	if entry.Postings, err = s.postingsByEntryID(ctx, entry.Ref); err != nil {
		return entity.Entry{}, false, err
	}

	return entry, true, nil
}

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

		// the day decides where the row sits in every running balance, so the accounts that touch
		// it rebuild on their next read instead of carrying a number that is no longer true
		if _, dirtyErr := tx.ExecContext(ctx, `
			UPDATE accounts SET balance_dirty = 1
			WHERE ref IN (SELECT account_ref FROM postings WHERE entry_ref = ?)`, ref); dirtyErr != nil {
			return fmt.Errorf("mark accounts dirty: %w", dirtyErr)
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

func (s *Store) ListEntries(
	ctx context.Context,
	filter entity.EntryFilter,
) ([]entity.Entry, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListEntries")
	defer endSpan()

	query, args := entryQuery(filter)

	out, err := scanRows(ctx, s.db, "entries", query, args, scanEntryRow)
	if err != nil {
		return nil, err
	}

	refs := make([]string, 0, len(out))

	for _, entry := range out {
		refs = append(refs, entry.Ref)
	}

	postings, err := s.postingsByEntryIDs(ctx, refs)
	if err != nil {
		return nil, err
	}

	for i := range out {
		out[i].Postings = postings[out[i].Ref]
	}

	if err := s.attachBalances(ctx, filter, refs, out); err != nil {
		return nil, err
	}

	return out, nil
}

func (s *Store) attachBalances(
	ctx context.Context,
	filter entity.EntryFilter,
	refs []string,
	entries []entity.Entry,
) error {
	if !filter.WithBalance || len(filter.AccountRefs) != 1 {
		return nil
	}

	balances, err := s.RunningBalances(ctx, filter.AccountRefs[0], refs)
	if err != nil {
		return err
	}

	reconciled, err := s.reconciledRunning(ctx, filter.AccountRefs[0], refs)
	if err != nil {
		return err
	}

	for index := range entries {
		if balance, found := balances[entries[index].Ref]; found {
			entries[index].RunningBalanceMinor = &balance
		}

		if balance, found := reconciled[entries[index].Ref]; found {
			entries[index].ReconciledBalanceMinor = &balance
		}
	}

	return nil
}

// reconciledRunning is the same walk as the book balance, counting only entries a statement has
// accounted for. A window function is what makes it cheap: one read per page, not one per row.
func (s *Store) reconciledRunning(
	ctx context.Context,
	accountRef string,
	entryRefs []string,
) (map[string]int64, error) {
	out := make(map[string]int64, len(entryRefs))

	if accountRef == "" || len(entryRefs) == 0 {
		return out, nil
	}

	args := []any{accountRef}

	for _, ref := range entryRefs {
		args = append(args, ref)
	}

	//nolint:gosec // G202: placeholders() emits only "?" and commas, never caller text
	query := `
		WITH walked AS (
			SELECT p.entry_ref,
			       SUM(CASE WHEN e.reconciled_at IS NOT NULL THEN p.base_amount_minor ELSE 0 END)
			         OVER (ORDER BY e.occurred_on, e.id ROWS UNBOUNDED PRECEDING) AS reconciled_minor
			FROM postings p
			JOIN entries e ON e.ref = p.entry_ref
			WHERE p.account_ref = ?
			  AND e.reversed_at IS NULL AND e.reversal_of_ref IS NULL
		)
		SELECT entry_ref, reconciled_minor FROM walked
		WHERE entry_ref IN (` + placeholders(len(entryRefs)) + `)`

	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("select reconciled running balances: %w", err)
	}

	defer func() { _ = rows.Close() }()

	for rows.Next() {
		var (
			ref     string
			balance int64
		)

		if scanErr := rows.Scan(&ref, &balance); scanErr != nil {
			return nil, fmt.Errorf("scan reconciled running balance: %w", scanErr)
		}

		out[ref] = balance
	}

	if err = rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate reconciled running balances: %w", err)
	}

	return out, nil
}

func (s *Store) RunningBalances(
	ctx context.Context,
	accountRef string,
	entryRefs []string,
) (map[string]int64, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.RunningBalances")
	defer endSpan()

	balances := make(map[string]int64, len(entryRefs))

	if accountRef == "" || len(entryRefs) == 0 {
		return balances, nil
	}

	var dirty bool

	err := s.db.QueryRowContext(ctx,
		`SELECT balance_dirty FROM accounts WHERE ref = ?`, accountRef).Scan(&dirty)
	if errors.Is(err, sql.ErrNoRows) {
		return balances, nil
	}

	if err != nil {
		return nil, fmt.Errorf("select account balance: %w", err)
	}

	if dirty {
		if rebuildErr := s.rebuildRunningBalances(ctx, accountRef); rebuildErr != nil {
			return nil, rebuildErr
		}
	}

	args := []any{accountRef}

	for _, ref := range entryRefs {
		args = append(args, ref)
	}

	//nolint:gosec // G202: placeholders() emits only "?" and commas, never caller text
	query := `
		SELECT entry_ref, balance_minor FROM entry_balances
		WHERE account_ref = ? AND entry_ref IN (` + placeholders(len(entryRefs)) + `)`

	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("select running balances: %w", err)
	}

	defer func() { _ = rows.Close() }()

	for rows.Next() {
		var (
			entryRef string
			balance  int64
		)

		if scanErr := rows.Scan(&entryRef, &balance); scanErr != nil {
			return nil, fmt.Errorf("scan running balance: %w", scanErr)
		}

		balances[entryRef] = balance
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate running balances: %w", err)
	}

	return balances, nil
}

func (s *Store) rebuildRunningBalances(ctx context.Context, accountRef string) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.rebuildRunningBalances")
	defer endSpan()

	return s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		return rebuildRunningBalancesInTx(ctx, tx, accountRef)
	})
}

func (s *Store) rebuildDirtyBalances(ctx context.Context) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.rebuildDirtyBalances")
	defer endSpan()

	refs, err := scanRows(ctx, s.db, "dirty accounts",
		`SELECT ref FROM accounts WHERE balance_dirty = 1`, nil,
		func(scanner interface{ Scan(dest ...any) error }) (string, error) {
			var ref string

			if scanErr := scanner.Scan(&ref); scanErr != nil {
				return "", fmt.Errorf("scan account ref: %w", scanErr)
			}

			return ref, nil
		})
	if err != nil {
		return err
	}

	for _, ref := range refs {
		if rebuildErr := s.rebuildRunningBalances(ctx, ref); rebuildErr != nil {
			return rebuildErr
		}
	}

	return nil
}

func rebuildRunningBalancesInTx(ctx context.Context, tx *sql.Tx, accountRef string) error {
	var dirty bool

	err := tx.QueryRowContext(ctx,
		`SELECT balance_dirty FROM accounts WHERE ref = ?`, accountRef).Scan(&dirty)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("select account balance: %w", err)
	}

	if !dirty {
		return nil
	}

	if _, err = tx.ExecContext(ctx,
		`DELETE FROM entry_balances WHERE account_ref = ?`, accountRef); err != nil {
		return fmt.Errorf("clear running balances: %w", err)
	}

	if _, err = tx.ExecContext(ctx, `
		INSERT INTO entry_balances
			(ref, account_ref, entry_ref, occurred_on, balance_minor)
		SELECT lower(hex(randomblob(16))), a.ref, running.entry_ref,
		       running.occurred_on, running.balance_minor
		FROM (
			SELECT e.id AS entry_id, e.ref AS entry_ref, e.occurred_on AS occurred_on,
			       SUM(SUM(p.base_amount_minor)) OVER (
			           ORDER BY e.occurred_on, e.id
			           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS balance_minor
			FROM postings p
			JOIN entries e ON e.ref = p.entry_ref
			JOIN accounts a ON a.ref = p.account_ref
			WHERE a.ref = ?
			GROUP BY e.id, e.ref, e.occurred_on
		) running
		JOIN accounts a ON a.ref = ?`, accountRef, accountRef); err != nil {
		return fmt.Errorf("rebuild running balances: %w", err)
	}

	if _, err = tx.ExecContext(ctx, `
		UPDATE accounts SET
			balance_minor = COALESCE(
				(SELECT SUM(p.base_amount_minor) FROM postings p WHERE p.account_ref = ?), 0),
			balance_through_on = (
				SELECT MAX(e.occurred_on)
				FROM postings p JOIN entries e ON e.ref = p.entry_ref
				WHERE p.account_ref = ?),
			balance_dirty = 0
		WHERE ref = ?`, accountRef, accountRef, accountRef); err != nil {
		return fmt.Errorf("store account balance: %w", err)
	}

	return nil
}

func (s *Store) postingsByEntryIDs(
	ctx context.Context,
	refs []string,
) (map[string][]entity.Posting, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.postingsByEntryIDs")
	defer endSpan()

	byEntry := make(map[string][]entity.Posting, len(refs))

	if len(refs) == 0 {
		return byEntry, nil
	}

	args := make([]any, 0, len(refs))
	for _, ref := range refs {
		args = append(args, ref)
	}

	//nolint:gosec // G202: placeholders() emits only "?" and commas, never caller text
	query := `
		SELECT p.entry_ref, p.account_ref, p.amount_minor, p.base_amount_minor,
		       p.fx_rate, p.fx_rate_date, p.fx_source
		FROM postings p
		JOIN accounts a ON a.ref = p.account_ref
		WHERE p.entry_ref IN (` + placeholders(len(refs)) + `)
		ORDER BY p.entry_ref, p.id`

	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("select postings: %w", err)
	}

	defer func() { _ = rows.Close() }()

	for rows.Next() {
		var (
			entryRef string
			p        entity.Posting
			rateDay  sql.NullString
		)

		if err := rows.Scan(&entryRef, &p.AccountRef, &p.AmountMinor,
			&p.BaseAmountMinor, &p.FXRate, &rateDay, &p.FXSource); err != nil {
			return nil, fmt.Errorf("scan posting: %w", err)
		}

		p.FXRateDate = rateDay.String
		byEntry[entryRef] = append(byEntry[entryRef], p)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate postings: %w", err)
	}

	return byEntry, nil
}

func entryQuery(filter entity.EntryFilter) (string, []any) {
	builder := newList("entries", entryColumns)

	if !filter.From.IsZero() {
		builder.gte("occurred_on", filter.From.Format(constant.DateLayout))
	}

	if !filter.To.IsZero() {
		builder.lte("occurred_on", filter.To.Format(constant.DateLayout))
	}

	builder.inSubquery("ref", entryAccountSubquery, filter.AccountRefs...)
	builder.inList("source", filter.Sources)
	builder.eq("currency", filter.Currency)
	entrySearch(builder, filter.Query)
	builder.inList("ref", filter.Refs)
	builder.inSubquery("payee_ref", payeeSubquery, filter.PayeeRefs...)
	entryAmountRange(builder, filter.AmountMin, filter.AmountMax)
	builder.nullFlag("reversed_at", filter.Reversed)
	builder.nullFlag("reconciled_at", filter.Reconciled)

	builder.beforeDay("entries.occurred_on", "entries.id", "entries", filter.Cursor)
	builder.orderBy("occurred_on DESC, id DESC")

	return builder.page(clampLimit(filter.Limit))
}

func entrySearch(builder *listQuery, term string) {
	if term == "" {
		return
	}

	pattern := "%" + escapeLike(term) + "%"

	builder.and(`(note LIKE ? ESCAPE '\' OR EXISTS (
		SELECT 1 FROM payees p WHERE p.ref = entries.payee_ref
		  AND p.name LIKE ? ESCAPE '\'))`,
		pattern, pattern)
}

func entryAmountRange(builder *listQuery, low, high *int64) {
	const match = `EXISTS (SELECT 1 FROM postings p
		WHERE p.entry_ref = entries.ref AND ABS(p.base_amount_minor) `

	switch {
	case low != nil && high != nil:
		builder.and(match+`BETWEEN ? AND ?)`, *low, *high)
	case low != nil:
		builder.and(match+`>= ?)`, *low)
	case high != nil:
		builder.and(match+`<= ?)`, *high)
	}
}

// ReconcileEntries ticks a batch off in one transaction. Reconciling an entry that is already
// reconciled is accepted and changes nothing, so a batch may be replayed.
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

	if original.ReversalOfRef != "" {
		return entity.Entry{}, fmt.Errorf(
			"%w: entry %s is the reversal of %s, so reverse that entry instead",
			entity.ErrInvalidState, ref, original.ReversalOfRef,
		)
	}

	reversal, err := reversalOf(original, reason, at)
	if err != nil {
		return entity.Entry{}, err
	}

	err = s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		res, execErr := tx.ExecContext(ctx, `
			UPDATE entries SET reversed_at = ?
			WHERE ref = ? AND reversed_at IS NULL`,
			at.Format(constant.TimestampLayout), original.Ref)
		if execErr != nil {
			return fmt.Errorf("mark reversed: %w", execErr)
		}

		affected, rowsErr := res.RowsAffected()
		if rowsErr != nil {
			return fmt.Errorf("reverse rows: %w", rowsErr)
		}

		if affected == 0 {
			return fmt.Errorf("%w: entry %s is already reversed", entity.ErrInvalidState, ref)
		}

		return insertReversal(ctx, tx, reversal, reason)
	})
	if err != nil {
		return entity.Entry{}, err
	}

	return s.reversalByReversalOfRef(ctx, original.Ref)
}

func insertReversal(ctx context.Context, tx *sql.Tx, reversal entity.Entry, reason string) error {
	if err := entity.CheckZeroSum(reversal.Postings); err != nil {
		return err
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
		return fmt.Errorf("insert reversal: %w", err)
	}

	reversalID, err := res.LastInsertId()
	if err != nil {
		return fmt.Errorf("reversal id: %w", err)
	}

	if err := insertPostings(ctx, tx, reversalRef,
		reversal.OccurredOn.Format(constant.DateLayout), reversal.Postings); err != nil {
		return err
	}

	return appendAudit(ctx, tx, auditRecord{
		Kind:   constant.AuditEntityEntry,
		ID:     reversalID,
		Ref:    reversalRef,
		Action: constant.AuditActionReverse,
		To: entity.EntryReversed{
			ReversalOfRef:    reversal.ReversalOfRef,
			ReversalEntryRef: reversalRef,
			Reason:           reason,
		},
	})
}

func (s *Store) reversalByReversalOfRef(ctx context.Context, originalRef string) (entity.Entry, error) {
	entry, err := s.scanEntry(ctx, s.db.QueryRowContext(ctx, `
		SELECT id, ref, occurred_on, payee_ref, note, currency, source, idempotency_key,
		       reversal_of_ref, reversed_at, reconciled_at, created_at, recurring_rule_ref,
		       (SELECT r.ref FROM entries r WHERE r.reversal_of_ref = entries.ref) AS reversed_by_ref
		FROM entries WHERE reversal_of_ref = ?`, originalRef))
	if err != nil {
		return entity.Entry{}, fmt.Errorf("select reversal: %w", err)
	}

	if entry.Postings, err = s.postingsByEntryID(ctx, entry.Ref); err != nil {
		return entity.Entry{}, err
	}

	return entry, nil
}

func (s *Store) scanEntry(ctx context.Context, row *sql.Row) (entity.Entry, error) {
	_ = ctx

	return scanEntryRow(row)
}

func scanEntryRow(scanner interface{ Scan(dest ...any) error }) (entity.Entry, error) {
	var (
		entry         entity.Entry
		payeeRef      sql.NullString
		note          sql.NullString
		clientID      sql.NullString
		reversalOfRef sql.NullString
		reversedByRef sql.NullString
		recurringRef  sql.NullString
		reversedRaw   sql.NullString
		reconciledRaw sql.NullString
		occurredRaw   string
		createdRaw    string
	)

	err := scanner.Scan(&entry.ID, &entry.Ref, &occurredRaw, &payeeRef, &note, &entry.Currency,
		&entry.Source, &clientID, &reversalOfRef, &reversedRaw, &reconciledRaw, &createdRaw,
		&recurringRef, &reversedByRef)
	if err != nil {
		return entity.Entry{}, err
	}

	if entry.OccurredOn, err = time.Parse(constant.DateLayout, occurredRaw); err != nil {
		return entity.Entry{}, fmt.Errorf("occurred_on %q: %w", occurredRaw, err)
	}

	if entry.CreatedAt, err = time.Parse(constant.TimestampLayout, createdRaw); err != nil {
		return entity.Entry{}, fmt.Errorf("created_at %q: %w", createdRaw, err)
	}

	entry.PayeeRef = payeeRef.String
	entry.ReversalOfRef = reversalOfRef.String
	entry.ReversedByRef = reversedByRef.String
	entry.RecurringRuleRef = recurringRef.String

	if reconciledRaw.Valid {
		stamp, parseErr := time.Parse(constant.TimestampLayout, reconciledRaw.String)
		if parseErr != nil {
			return entity.Entry{}, fmt.Errorf("reconciled_at %q: %w", reconciledRaw.String, parseErr)
		}

		entry.ReconciledAt = &stamp
	}

	if reversedRaw.Valid {
		at, parseErr := time.Parse(constant.TimestampLayout, reversedRaw.String)
		if parseErr != nil {
			return entity.Entry{}, fmt.Errorf("reversed_at %q: %w", reversedRaw.String, parseErr)
		}

		entry.ReversedAt = &at
	}

	entry.Note = note.String
	entry.IdempotencyKey = clientID.String

	return entry, nil
}

func (s *Store) EntryRefsByIdempotencyKeys(
	ctx context.Context,
	keys []string,
) (map[string]string, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.EntryRefsByIdempotencyKeys")
	defer endSpan()

	out := make(map[string]string, len(keys))

	if len(keys) == 0 {
		return out, nil
	}

	args := make([]any, 0, len(keys))
	for _, key := range keys {
		args = append(args, key)
	}

	//nolint:gosec // G202: placeholders() emits only "?" and commas, never caller text
	rows, err := s.db.QueryContext(ctx, `
		SELECT idempotency_key, ref FROM entries
		WHERE idempotency_key IN (`+placeholders(len(keys))+`)`, args...)
	if err != nil {
		return nil, fmt.Errorf("select idempotent entries: %w", err)
	}

	defer func() { _ = rows.Close() }()

	for rows.Next() {
		var key, ref string

		if scanErr := rows.Scan(&key, &ref); scanErr != nil {
			return nil, fmt.Errorf("scan idempotent entry: %w", scanErr)
		}

		out[key] = ref
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate idempotent entries: %w", err)
	}

	return out, nil
}

func (s *Store) ClashCandidates(
	ctx context.Context,
	accountRef string,
	from, to time.Time,
) ([]entity.ClashCandidate, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ClashCandidates")
	defer endSpan()

	if accountRef == "" {
		return nil, nil
	}

	refs, err := scanRows(ctx, s.db, "clash candidates", `
		SELECT e.ref, e.occurred_on, e.currency, ABS(p.amount_minor)
		FROM entries e
		JOIN postings p ON p.entry_ref = e.ref
		WHERE p.account_ref = ?
		  AND e.reversed_at IS NULL
		  AND e.occurred_on >= ? AND e.occurred_on <= ?
		ORDER BY e.occurred_on ASC, e.id ASC`,
		[]any{accountRef, from.Format(constant.DateLayout), to.Format(constant.DateLayout)},
		scanClashCandidate)
	if err != nil {
		return nil, err
	}

	return refs, nil
}

func scanClashCandidate(
	scanner interface{ Scan(dest ...any) error },
) (entity.ClashCandidate, error) {
	var (
		candidate entity.ClashCandidate
		day       string
	)

	if err := scanner.Scan(&candidate.Ref, &day, &candidate.Currency, &candidate.AmountMinor); err != nil {
		return entity.ClashCandidate{}, fmt.Errorf("scan clash candidate: %w", err)
	}

	parsed, err := time.Parse(constant.DateLayout, day)
	if err != nil {
		return entity.ClashCandidate{}, fmt.Errorf("clash candidate day %q: %w", day, err)
	}

	candidate.OccurredOn = parsed

	return candidate, nil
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

func (s *Store) requiredEntry(ctx context.Context, ref string) (entity.Entry, error) {
	entry, found, err := s.EntryByRef(ctx, ref)
	if err != nil {
		return entity.Entry{}, err
	}

	if !found {
		return entity.Entry{}, fmt.Errorf("%w: entry %s", entity.ErrNotFound, ref)
	}

	return entry, nil
}

// moveRecurringLink hands the schedule to the replacement. The live row is the one an occurrence
// list must count, and `entries(recurring_rule_ref, occurred_on)` is unique, so the original lets go
// of the link before the replacement takes it — the pair still reads as one occurrence of it.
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

func pairReconciledError(ref string) error {
	return fmt.Errorf(
		"%w: entry %s is part of a reversal pair, counted on neither side",
		entity.ErrInvalidState, ref,
	)
}
