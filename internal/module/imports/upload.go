package imports

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/csv"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"strings"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
)

func (s *Service) storeStatement(ctx context.Context, in CreateInput) error {
	_, err := s.blobs.Put(ctx, extraction.Artifact{
		Filename:    in.Filename,
		ContentType: statementType,
		Bytes:       in.Statement,
	})
	if err != nil {
		return fmt.Errorf("store statement: %w", err)
	}

	return nil
}

func (s *Service) upload(ctx context.Context, in ChunkInput) (entity.ImportUpload, error) {
	upload, found, err := s.batches.ImportUploadByIdempotencyKey(ctx, in.IdempotencyKey)
	if err != nil {
		return entity.ImportUpload{}, err
	}

	if found {
		return upload, nil
	}

	now := s.clock.Now()

	created, err := s.batches.InsertImportUpload(ctx, entity.ImportUpload{
		IdempotencyKey: in.IdempotencyKey,
		Filename:       in.Filename,
		ChunkTotal:     in.ChunkTotal,
		Status:         constant.ImportUploadStatusOpen,
		CreatedAt:      now,
		UpdatedAt:      now,
	})
	if err != nil {
		return entity.ImportUpload{}, fmt.Errorf("open upload: %w", err)
	}

	return created, nil
}

func (s *Service) storeChunk(
	ctx context.Context,
	upload entity.ImportUpload,
	in ChunkInput,
) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.StoreChunk")
	defer endSpan()

	sum := sha256.Sum256(in.Bytes)
	chunkHash := hex.EncodeToString(sum[:])

	if err := s.parts.Truncate(ctx, in.IdempotencyKey, upload.ReceivedBytes); err != nil {
		return false, fmt.Errorf("align import part: %w", err)
	}

	size, err := s.parts.Append(ctx, in.IdempotencyKey, in.Bytes)
	if err != nil {
		return false, err
	}

	inserted, err := s.batches.AppendImportChunk(
		ctx, upload.Ref, in.ChunkIndex, int64(len(in.Bytes)), chunkHash, s.clock.Now(),
	)
	if err != nil {
		return false, errors.Join(err, s.parts.Truncate(ctx, in.IdempotencyKey, size-int64(len(in.Bytes))))
	}

	if inserted {
		return false, nil
	}

	return true, s.parts.Truncate(ctx, in.IdempotencyKey, size-int64(len(in.Bytes)))
}

func (s *Service) assemble(
	ctx context.Context,
	upload entity.ImportUpload,
	in ChunkInput,
) (ChunkResult, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Imports.Assemble")
	defer endSpan()

	body, err := s.parts.Read(ctx, in.IdempotencyKey)
	if err != nil {
		return ChunkResult{}, err
	}

	sum := sha256.Sum256(body)
	fileHash := hex.EncodeToString(sum[:])

	batch, created, err := s.Create(ctx, CreateInput{
		IdempotencyKey: in.IdempotencyKey,
		AccountRef:     in.AccountRef,
		Filename:       upload.Filename,
		FileHash:       fileHash,
		Statement:      body,
	})
	if err != nil {
		return ChunkResult{}, err
	}

	now := s.clock.Now()

	if _, err := s.batches.CompleteImportUpload(ctx, upload.Ref, fileHash, now); err != nil {
		return ChunkResult{}, err
	}

	if err := s.parts.Remove(ctx, in.IdempotencyKey); err != nil {
		return ChunkResult{}, err
	}

	upload.Status = constant.ImportUploadStatusComplete
	upload.FileHash = fileHash
	upload.CompletedAt = &now

	return ChunkResult{Upload: upload, Batch: batch, Created: created}, nil
}

func checkChunk(upload entity.ImportUpload, in ChunkInput) error {
	if !upload.IsOpen() {
		return fmt.Errorf("%w: upload %s is %s",
			entity.ErrImportClosed, upload.Ref, upload.Status)
	}

	if in.ChunkTotal != upload.ChunkTotal {
		return fmt.Errorf("%w: upload %s takes %d chunks, got %d",
			entity.ErrImportChunkConflict, upload.Ref, upload.ChunkTotal, in.ChunkTotal)
	}

	if in.ChunkIndex < 0 || in.ChunkIndex >= upload.ChunkTotal {
		return fmt.Errorf("%w: chunk %d is outside 0..%d",
			entity.ErrInvalidImport, in.ChunkIndex, upload.ChunkTotal-1)
	}

	return nil
}

func parseStatement(body []byte) ([]statementRow, error) {
	reader := csv.NewReader(bytes.NewReader(body))
	reader.FieldsPerRecord = -1
	reader.LazyQuotes = true

	header, err := reader.Read()
	if err != nil {
		return nil, fmt.Errorf(
			"%w: the header must include occurred_on, amount_minor and description",
			entity.ErrInvalidImport,
		)
	}

	index := map[string]int{}
	for i, h := range header {
		index[strings.TrimSpace(h)] = i
	}

	for _, required := range []string{"occurred_on", "amount_minor", "description"} {
		if _, ok := index[required]; !ok {
			return nil, fmt.Errorf("%w: the header must include %q", entity.ErrInvalidImport, required)
		}
	}

	out := make([]statementRow, 0)

	for {
		record, readErr := reader.Read()

		if errors.Is(readErr, io.EOF) {
			break
		}

		if readErr != nil {
			out = append(out, unreadableRow())
			break
		}

		out = append(out, parseRow(record, index))
	}

	return out, nil
}

func parseRow(record []string, index map[string]int) statementRow {
	get := func(name string) string {
		if i, ok := index[name]; ok && i < len(record) {
			return strings.TrimSpace(record[i])
		}

		return ""
	}

	occurredOn, err := validating.Day(get("occurred_on"), "occurred_on")
	if err != nil {
		return unreadableRow()
	}

	amount, err := validating.Money(get("amount_minor"), "amount_minor")
	if err != nil {
		return unreadableRow()
	}

	description := get("description")
	if len([]rune(description)) > maxDescription {
		return unreadableRow()
	}

	row := statementRow{
		OccurredOn:  occurredOn,
		AmountMinor: amount,
		Description: description,
		Valid:       true,
	}
	if cur := get("currency"); cur != "" {
		row.Currency = cur
	}

	return row
}

func unreadableRow() statementRow {
	return statementRow{Description: "unreadable statement row"}
}
