package handlers

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/repository/iconstore"
)

const (
	defaultIconMaxBytes int64 = 256 << 10
	iconFormMemory      int64 = 1 << 20
)

type iconPathRequest struct {
	Hash string `path:"hash" validate:"required,sha256hex"`
}

type iconResponse struct {
	Hash        string `json:"hash"`
	ContentType string `json:"content_type"`
	Bytes       int64  `json:"bytes"`
}

var (
	eventAttrPattern    = regexp.MustCompile(`(?i)\son[a-z]+\s*=`)
	externalHrefPattern = regexp.MustCompile(`(?i)(href|src)\s*=\s*["']\s*(https?:|//|data:)`)
)

// @Summary     Upload a small icon for an account, category or payee
// @Description PNG, WebP, GIF or sanitized SVG, capped by the instance's icon limit; stored locally and content-addressed.
// @Tags        icons
// @Accept      mpfd
// @Produce     json
// @Param       file formData file true "icon image"
// @Success     201 {object} iconResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/icons [post]
func (s *Server) UploadIcon(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Icons.Upload")
	defer endSpan()

	limit := s.deps.MaxIconBytes
	if limit <= 0 {
		limit = defaultIconMaxBytes
	}

	r.Body = http.MaxBytesReader(w, r.Body, limit+captureEnvelopeSlack)
	if err := r.ParseMultipartForm(iconFormMemory); err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput,
			"icon upload could not be read")

		return
	}

	file, _, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, "icon needs a file part")

		return
	}

	defer func() { _ = file.Close() }()

	data, err := io.ReadAll(io.LimitReader(file, limit+1))
	if err != nil {
		s.InternalError(ctx, w, err)

		return
	}

	if len(data) == 0 {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, "icon file is empty")

		return
	}

	if int64(len(data)) > limit {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput,
			"icon is larger than the instance limit")

		return
	}

	contentType, ok := detectIcon(data)
	if !ok {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput,
			"icon must be PNG, WebP, SVG or GIF")

		return
	}

	sum := sha256.Sum256(data)
	hash := hex.EncodeToString(sum[:])

	if err := s.deps.Icons.Put(ctx, hash, data); err != nil {
		s.InternalError(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusCreated, iconResponse{
		Hash: hash, ContentType: contentType, Bytes: int64(len(data)),
	})
}

// @Summary     Read an uploaded icon by its content hash
// @Description Serves the stored icon with its detected content type; SVGs are sandboxed by CSP.
// @Tags        icons
// @Produce     image/png, image/webp, image/svg+xml, image/gif
// @Param       hash path string true "64 lowercase hex content hash"
// @Success     200 {file} file
// @Failure     401 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Router      /api/icons/{hash} [get]
func (s *Server) GetIcon(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Icons.Get")
	defer endSpan()

	var path iconPathRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	data, err := s.deps.Icons.Open(ctx, path.Hash)
	if err != nil {
		if errors.Is(err, iconstore.ErrNotFound) {
			httpx.WriteError(w, http.StatusNotFound, "not_found", "no uploaded icon with that hash")

			return
		}

		s.InternalError(ctx, w, err)

		return
	}

	contentType, ok := detectIcon(data)
	if !ok {
		s.InternalError(ctx, w, errors.New("stored icon is not a supported image"))

		return
	}

	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Content-Length", strconv.Itoa(len(data)))
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")

	if contentType == "image/svg+xml" {
		w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")
	}

	w.WriteHeader(http.StatusOK)

	if _, err := w.Write(data); err != nil {
		s.deps.Logger.Error(ctx, "stream icon", slog.String("error", err.Error()))
	}
}

// detectIcon checks the bytes, not the filename: the format decides what the browser gets.
func detectIcon(data []byte) (string, bool) {
	switch {
	case bytes.HasPrefix(data, []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}):
		return "image/png", true
	case bytes.HasPrefix(data, []byte("GIF87a")) || bytes.HasPrefix(data, []byte("GIF89a")):
		return "image/gif", true
	case len(data) >= 12 && bytes.Equal(data[:4], []byte("RIFF")) &&
		bytes.Equal(data[8:12], []byte("WEBP")):
		return "image/webp", true
	case safeSVG(data):
		return "image/svg+xml", true
	default:
		return "", false
	}
}

func safeSVG(data []byte) bool {
	trimmed := bytes.TrimSpace(bytes.TrimPrefix(data, []byte{0xef, 0xbb, 0xbf}))
	lower := strings.ToLower(string(trimmed))

	if !strings.HasPrefix(lower, "<svg") && !strings.HasPrefix(lower, "<?xml") {
		return false
	}

	if !strings.Contains(lower, "<svg") {
		return false
	}

	for _, banned := range []string{"<script", "<foreignobject", "<iframe", "javascript:", "onload="} {
		if strings.Contains(lower, banned) {
			return false
		}
	}

	return !eventAttrPattern.MatchString(lower) && !externalHrefPattern.MatchString(lower)
}
