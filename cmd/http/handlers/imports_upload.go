package handlers

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/idem"
	"github.com/dimasbaguspm/spenicle/internal/module/imports"
)

func (s *Server) writeChunk(
	ctx context.Context,
	w http.ResponseWriter,
	request importUploadRequest,
	chunk importChunkFields,
) {
	result, err := s.deps.Imports.AppendChunk(ctx, imports.ChunkInput{
		IdempotencyKey: request.IdempotencyKey,
		AccountRef:     request.AccountRef,
		Filename:       request.Filename,
		ChunkIndex:     chunk.Index,
		ChunkTotal:     chunk.Total,
		Bytes:          request.Statement,
	})
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if result.Complete() {
		status := http.StatusOK
		if result.Created {
			status = http.StatusCreated
		}

		response := toImportResponse(result.Batch, true)
		s.suggestCategories(ctx, response.Rows)

		httpx.WriteJSON(w, status, response)

		return
	}

	status := http.StatusAccepted
	if result.Repeated {
		status = http.StatusOK
	}

	httpx.WriteJSON(w, status, importChunkResponse{
		Ref:            result.Upload.Ref,
		IdempotencyKey: result.Upload.IdempotencyKey,
		ReceivedChunks: result.Upload.ReceivedChunks,
		ChunkTotal:     result.Upload.ChunkTotal,
		ReceivedBytes:  strconv.FormatInt(result.Upload.ReceivedBytes, 10),
	})
}

func (s *Server) resolveIdempotencyKey(
	ctx context.Context,
	w http.ResponseWriter,
	request *importUploadRequest,
	chunk importChunkFields,
) bool {
	request.IdempotencyKey = idem.Normalize(request.IdempotencyKey)
	if request.IdempotencyKey != "" {
		return true
	}

	if chunk.Index > 0 {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput,
			"send the idempotency_key the first chunk answered with")

		return false
	}

	minted, err := idem.Mint(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return false
	}

	request.IdempotencyKey = minted

	return true
}

func readImportUpload(
	w http.ResponseWriter,
	r *http.Request,
	limit int64,
) (importUploadRequest, importChunkFields, bool, error) {
	bodyCap := limit + captureEnvelopeSlack
	r.Body = http.MaxBytesReader(w, r.Body, bodyCap)

	//nolint:gosec // G120: r.Body is capped by the MaxBytesReader above.
	if err := r.ParseMultipartForm(limit); err != nil {
		return importUploadRequest{}, importChunkFields{}, false, fmt.Errorf("multipart: %w", err)
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		return importUploadRequest{}, importChunkFields{}, false,
			errors.New("multipart body needs a file part named file")
	}

	defer func() { _ = file.Close() }()

	body, err := io.ReadAll(io.LimitReader(file, limit+1))
	if err != nil {
		return importUploadRequest{}, importChunkFields{}, false, fmt.Errorf("read statement: %w", err)
	}

	if int64(len(body)) > limit {
		return importUploadRequest{}, importChunkFields{}, false,
			fmt.Errorf("statement is larger than %d bytes", limit)
	}

	chunk, chunked, err := readChunkFields(r)
	if err != nil {
		return importUploadRequest{}, importChunkFields{}, false, err
	}

	sum := sha256.Sum256(body)

	return importUploadRequest{
		IdempotencyKey: strings.TrimSpace(r.FormValue("idempotency_key")),
		AccountRef:     strings.TrimSpace(r.FormValue("account_ref")),
		Filename:       header.Filename,
		FileHash:       hex.EncodeToString(sum[:]),
		Statement:      body,
	}, chunk, chunked, nil
}
