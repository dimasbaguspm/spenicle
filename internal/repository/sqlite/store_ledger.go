package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const entryColumns = `id, ref, occurred_on, payee_ref, note, currency, source, idempotency_key,
	reversal_of_ref, reversed_at, reconciled_at, created_at, recurring_rule_ref,
	(SELECT r.ref FROM entries r WHERE r.reversal_of_ref = entries.ref
	  AND r.reversed_at IS NULL ORDER BY r.id DESC LIMIT 1) AS reversed_by_ref`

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

func (s *Store) SuggestNotes(
	ctx context.Context,
	query string,
	limit int,
) ([]entity.NoteSuggestion, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.SuggestNotes")
	defer endSpan()

	pattern := "%" + escapeLike(query) + "%"
	out := make([]entity.NoteSuggestion, 0, limit)

	err := scanEach(ctx, s.db, "note suggestions", `
		SELECT note, COUNT(*) AS uses, MAX(occurred_on) AS last_on
		FROM entries
		WHERE note IS NOT NULL AND trim(note) <> ''
		  AND reversed_at IS NULL AND reversal_of_ref IS NULL
		  AND note LIKE ? ESCAPE '\'
		GROUP BY note
		ORDER BY uses DESC, last_on DESC, note ASC
		LIMIT ?`, []any{pattern, limit}, func(row rowScanner) error {
		var (
			suggestion entity.NoteSuggestion
			lastOn     string
		)

		if scanErr := row.Scan(&suggestion.Note, &suggestion.Uses, &lastOn); scanErr != nil {
			return fmt.Errorf("scan note suggestion: %w", scanErr)
		}

		parsed, parseErr := time.Parse(constant.DateLayout, lastOn)
		if parseErr != nil {
			return fmt.Errorf("last_on %q: %w", lastOn, parseErr)
		}

		suggestion.LastOn = parsed
		out = append(out, suggestion)

		return nil
	})
	if err != nil {
		return nil, err
	}

	return out, nil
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
	builder.pairFlag("reversed_at", "reversal_of_ref", filter.Reversed)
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

func (s *Store) scanEntry(ctx context.Context, row *sql.Row) (entity.Entry, error) {
	_ = ctx

	return scanEntryRow(row)
}

func scanEntryRow(scanner rowScanner) (entity.Entry, error) {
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
	err := scanEach(ctx, s.db, "idempotent entries", `
		SELECT idempotency_key, ref FROM entries
		WHERE idempotency_key IN (`+placeholders(len(keys))+`)`, args, func(row rowScanner) error {
		var key, ref string

		if scanErr := row.Scan(&key, &ref); scanErr != nil {
			return fmt.Errorf("scan idempotent entry: %w", scanErr)
		}

		out[key] = ref

		return nil
	})
	if err != nil {
		return nil, err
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
		  AND e.reversed_at IS NULL AND e.reversal_of_ref IS NULL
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
	scanner rowScanner,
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

func (s *Store) EntryRefsByImportFileHash(
	ctx context.Context,
	fileHash string,
) (map[int]string, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.EntryRefsByImportFileHash")
	defer endSpan()

	prefix := escapeLike("import:"+fileHash+":") + "%"

	refs := map[int]string{}

	err := scanEach(ctx, s.db, "import file entries", `
		SELECT ref, idempotency_key FROM entries
		WHERE idempotency_key LIKE ? ESCAPE '\'`, []any{prefix}, func(row rowScanner) error {
		var (
			ref string
			key string
		)
		if scanErr := row.Scan(&ref, &key); scanErr != nil {
			return fmt.Errorf("scan import file entry: %w", scanErr)
		}

		lastColon := strings.LastIndexByte(key, ':')
		if lastColon < 0 {
			return nil
		}

		index, convErr := strconv.Atoi(key[lastColon+1:])
		if convErr == nil {
			refs[index] = ref
		}

		return nil
	})
	if err != nil {
		return nil, err
	}

	return refs, nil
}
