package imports

import (
	"context"
	"encoding/json"
	"fmt"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/ledger"
	"github.com/dimasbaguspm/spenicle/internal/repository"
)

const (
	statementHeader  = "occurred_on,amount_minor,description"
	statementColumns = 3
	maxDescription   = 500
	draftTTL         = 24 * time.Hour
	possibleWindow   = 3
	hoursPerDay      = 24
	clientIDPrefix   = "import:"
	statementType    = "text/csv"
)

type Service struct {
	batches    repository.Imports
	events     repository.ImportEvents
	entries    repository.Ledger
	accounts   repository.Accounts
	postings   ledger.Contract
	blobs      ArtifactStore
	parts      PartFiles
	base       BaseCurrencySource
	clock      TimeSource
	options    Options
	chunkLocks sync.Map
}

type (
	BaseCurrencySource interface {
		BaseCurrency(ctx context.Context) (string, error)
	}
	TimeSource interface{ Now() time.Time }
)

func New(
	batches repository.Imports,
	events repository.ImportEvents,
	entries repository.Ledger,
	accounts repository.Accounts,
	postings ledger.Contract,
	blobs ArtifactStore,
	parts PartFiles,
	base BaseCurrencySource,
	clock TimeSource,
	options Options,
) *Service {
	if options.CommitChunk < 1 {
		options.CommitChunk = 1
	}

	return &Service{
		batches: batches, events: events, entries: entries, accounts: accounts,
		postings: postings, blobs: blobs, parts: parts, base: base, clock: clock,
		options: options,
	}
}

var _ Contract = (*Service)(nil)

type statementRow struct {
	OccurredOn  time.Time
	AmountMinor int64
	Currency    string
	Description string
	Valid       bool
}

type eventFields struct {
	Fields []string `json:"fields"`
}

type eventReason struct {
	Reason string `json:"reason"`
}

type commitProgress struct {
	RowsDone  int `json:"rows_done"`
	RowsTotal int `json:"rows_total"`
}

func (s *Service) Create(ctx context.Context, in CreateInput) (entity.ImportBatch, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.Create")
	defer endSpan()

	existing, found, err := s.batches.ImportBatchByIdempotencyKey(ctx, in.IdempotencyKey)
	if err != nil {
		return entity.ImportBatch{}, false, err
	}

	if found {
		return s.resume(ctx, existing, in.FileHash)
	}

	now := s.clock.Now()

	draft, err := s.draft(ctx, in, now)
	if err != nil {
		return entity.ImportBatch{}, false, err
	}

	if storeErr := s.storeStatement(ctx, in); storeErr != nil {
		return entity.ImportBatch{}, false, storeErr
	}

	saved, err := s.batches.InsertImportBatchWithEvent(ctx, draft, s.makeEvent(
		draft, constant.ImportEventUploaded, nil, "",
	))
	if err != nil {
		return s.raced(ctx, in, err)
	}

	return saved, true, nil
}

func (s *Service) AppendChunk(ctx context.Context, in ChunkInput) (ChunkResult, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.AppendChunk")
	defer endSpan()

	lockValue, _ := s.chunkLocks.LoadOrStore(in.IdempotencyKey, &sync.Mutex{})
	lock, _ := lockValue.(*sync.Mutex)
	lock.Lock()
	defer lock.Unlock()

	existing, found, err := s.batches.ImportBatchByIdempotencyKey(ctx, in.IdempotencyKey)
	if err != nil {
		return ChunkResult{}, err
	}

	if found {
		batch, _, resumeErr := s.resume(ctx, existing, "")

		return ChunkResult{Batch: batch}, resumeErr
	}

	upload, err := s.upload(ctx, in)
	if err != nil {
		return ChunkResult{}, err
	}

	if checkErr := checkChunk(upload, in); checkErr != nil {
		return ChunkResult{}, checkErr
	}

	repeated, err := s.storeChunk(ctx, upload, in)
	if err != nil {
		return ChunkResult{}, err
	}

	upload, found, err = s.batches.ImportUploadByRef(ctx, upload.Ref)
	if err != nil {
		return ChunkResult{}, err
	}

	if !found {
		return ChunkResult{}, fmt.Errorf("%w: import upload %s", entity.ErrNotFound, upload.Ref)
	}

	if upload.ReceivedChunks < upload.ChunkTotal {
		return ChunkResult{Upload: upload, Repeated: repeated}, nil
	}

	return s.assemble(ctx, upload, in)
}

func (s *Service) List(
	ctx context.Context,
	filter entity.ImportFilter,
) ([]entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.List")
	defer endSpan()

	return s.batches.ListImportBatches(ctx, filter)
}

func (s *Service) Get(ctx context.Context, ref string) (entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.Get")
	defer endSpan()

	batch, found, err := s.batches.ImportBatchByRef(ctx, ref)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	if !found {
		return entity.ImportBatch{}, fmt.Errorf("%w: import batch %s", entity.ErrNotFound, ref)
	}

	return s.load(ctx, batch)
}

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

func (s *Service) Review(ctx context.Context, ref string, review Review) (entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.Review")
	defer endSpan()

	batch, found, err := s.batches.ImportBatchByRef(ctx, ref)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	if !found {
		return entity.ImportBatch{}, fmt.Errorf("%w: import batch %s", entity.ErrNotFound, ref)
	}

	switch review.Action {
	case constant.ImportActionCommit:
		return s.commit(ctx, batch)
	case constant.ImportActionReject:
		return s.reject(ctx, batch, review)
	default:
		return entity.ImportBatch{}, fmt.Errorf("%w: action %q",
			entity.ErrInvalidImport, review.Action)
	}
}

func (s *Service) ListEvents(
	ctx context.Context,
	ref string,
	filter entity.ImportEventFilter,
) ([]entity.ImportEvent, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.ListEvents")
	defer endSpan()

	batch, found, err := s.batches.ImportBatchByRef(ctx, ref)
	if err != nil {
		return nil, err
	}

	if !found {
		return nil, fmt.Errorf("%w: import batch %s", entity.ErrNotFound, ref)
	}

	filter.BatchRef = batch.Ref

	return s.events.ListImportEvents(ctx, filter)
}

func (s *Service) reject(
	ctx context.Context,
	batch entity.ImportBatch,
	review Review,
) (entity.ImportBatch, error) {
	if batch.Status == constant.ImportStatusRejected {
		return s.load(ctx, batch)
	}

	if batch.Status != constant.ImportStatusDraft {
		return entity.ImportBatch{}, closedError(batch)
	}

	payload := ""
	if review.Reason != "" {
		payload = jsonPayload(eventReason{review.Reason})
	}

	closed, err := s.batches.CloseImportBatch(
		ctx, batch.Ref, constant.ImportStatusRejected, constant.ImportStatusDraft,
		s.clock.Now(), s.makeEvent(batch, constant.ImportEventRejected, nil, payload),
	)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	return s.load(ctx, closed)
}

func (s *Service) knownAccounts(
	ctx context.Context,
	rows []entity.ImportRow,
	categoryRef string,
) (map[string]entity.Account, error) {
	known := make(map[string]entity.Account, len(rows)+1)

	for _, row := range rows {
		for _, ref := range []string{row.AccountRef, categoryOf(row, categoryRef)} {
			if ref == "" {
				continue
			}

			if _, seen := known[ref]; seen {
				continue
			}

			account, found, err := s.accounts.AccountByRef(ctx, ref)
			if err != nil {
				return nil, fmt.Errorf("resolve posting account: %w", err)
			}

			if !found {
				return nil, fmt.Errorf("%w: account %s", entity.ErrNotFound, ref)
			}

			known[ref] = account
		}
	}

	return known, nil
}

func categoryOf(row entity.ImportRow, fallback string) string {
	if row.CategoryRef != "" {
		return row.CategoryRef
	}

	return fallback
}

func buildRows(
	parsed []statementRow,
	account entity.Account,
	currency string,
	now time.Time,
) []entity.ImportRow {
	rows := make([]entity.ImportRow, 0, len(parsed))

	for index, row := range parsed {
		rowCurrency := currency
		if row.Currency != "" {
			rowCurrency = row.Currency
		}

		built := entity.ImportRow{
			RowIndex:    index,
			OccurredOn:  row.OccurredOn,
			AmountMinor: row.AmountMinor,
			Currency:    rowCurrency,
			Description: row.Description,
			AccountRef:  account.Ref,
			Status:      constant.ImportRowStatusPending,
			CreatedAt:   now,
			UpdatedAt:   now,
		}

		if !row.Valid {
			built.Status = constant.ImportRowStatusSkipped
			built.ClashKind = constant.ImportClashInvalidRow
		}

		rows = append(rows, built)
	}

	return rows
}

func (s *Service) draft(ctx context.Context, in CreateInput, now time.Time) (entity.ImportBatch, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.Draft")
	defer endSpan()

	parsed, err := parseStatement(in.Statement)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	if s.options.MaxRows > 0 && len(parsed) > s.options.MaxRows {
		return entity.ImportBatch{}, fmt.Errorf("%w: %d rows, the limit is %d",
			entity.ErrInvalidImport, len(parsed), s.options.MaxRows)
	}

	telemetry.RecordImportRows(ctx, int64(len(parsed)))

	account, err := s.defaultAccount(ctx, in.AccountRef)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	currency, err := s.base.BaseCurrency(ctx)
	if err != nil {
		return entity.ImportBatch{}, fmt.Errorf("base currency: %w", err)
	}

	batch := entity.ImportBatch{
		IdempotencyKey: in.IdempotencyKey,
		TraceParent:    telemetry.TraceParent(ctx),
		FileHash:       in.FileHash,
		Filename:       in.Filename,
		Status:         constant.ImportStatusDraft,
		RowsTotal:      len(parsed),
		Currency:       currency,
		CreatedAt:      now, ExpiresAt: now.Add(draftTTL),
	}

	batch.Rows = buildRows(parsed, account, currency, now)

	rows, err := s.detect(ctx, in.FileHash, batch.Rows)
	if err != nil {
		return entity.ImportBatch{}, err
	}

	batch.Rows = rows

	return batch, nil
}

func (s *Service) defaultAccount(ctx context.Context, ref string) (entity.Account, error) {
	if ref == "" {
		return s.unsorted(ctx)
	}

	account, found, err := s.accounts.AccountByRef(ctx, ref)
	if err != nil {
		return entity.Account{}, fmt.Errorf("import account: %w", err)
	}

	if !found {
		return entity.Account{}, fmt.Errorf("%w: account %s", entity.ErrNotFound, ref)
	}

	return account, nil
}

func (s *Service) unsorted(ctx context.Context) (entity.Account, error) {
	account, found, err := s.accounts.FindAccount(
		ctx, constant.SeedExpenseAccount, constant.AccountKindExpense,
	)
	if err != nil {
		return entity.Account{}, fmt.Errorf("unsorted account: %w", err)
	}

	if !found {
		return entity.Account{}, fmt.Errorf("%w: account %s",
			entity.ErrNotFound, constant.SeedExpenseAccount)
	}

	return account, nil
}

func (s *Service) resume(
	ctx context.Context,
	batch entity.ImportBatch,
	fileHash string,
) (entity.ImportBatch, bool, error) {
	if fileHash != "" && batch.FileHash != fileHash {
		if err := s.record(ctx, batch, constant.ImportEventConflictRefused, ""); err != nil {
			return entity.ImportBatch{}, false, err
		}

		return entity.ImportBatch{}, false,
			fmt.Errorf("%w: %s", entity.ErrImportConflict, batch.IdempotencyKey)
	}

	if err := s.record(ctx, batch, constant.ImportEventResumed, ""); err != nil {
		return entity.ImportBatch{}, false, err
	}

	loaded, err := s.load(ctx, batch)
	if err != nil {
		return entity.ImportBatch{}, false, err
	}

	return loaded, false, nil
}

func (s *Service) raced(
	ctx context.Context,
	in CreateInput,
	cause error,
) (entity.ImportBatch, bool, error) {
	existing, found, err := s.batches.ImportBatchByIdempotencyKey(ctx, in.IdempotencyKey)
	if err != nil || !found {
		return entity.ImportBatch{}, false, cause
	}

	return s.resume(ctx, existing, in.FileHash)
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

func closedError(batch entity.ImportBatch) error {
	return fmt.Errorf("%w: %s is %s", entity.ErrImportClosed, batch.Ref, batch.Status)
}

func firstEdit(edited *time.Time, now time.Time) *time.Time {
	if edited != nil {
		return edited
	}

	return &now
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

func rowIdempotencyKey(fileHash string, index int) string {
	return clientIDPrefix + fileHash + ":" + strconv.Itoa(index)
}

func absolute(amount int64) int64 {
	if amount < 0 {
		return -amount
	}

	return amount
}

func findRow(rows []entity.ImportRow, index int64) (entity.ImportRow, error) {
	for _, row := range rows {
		if int64(row.RowIndex) == index {
			return row, nil
		}
	}

	return entity.ImportRow{}, fmt.Errorf("%w: import row %d", entity.ErrNotFound, index)
}

func acceptedOnly(rows []entity.ImportRow) []entity.ImportRow {
	accepted := make([]entity.ImportRow, 0, len(rows))

	for _, row := range rows {
		if row.Status == constant.ImportRowStatusAccepted {
			accepted = append(accepted, row)
		}
	}

	return accepted
}

func batchCurrency(row entity.ImportRow, batch entity.ImportBatch) string {
	if row.Currency != "" {
		return row.Currency
	}

	return batch.Currency
}
