package handlers

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
)

func TestReadCaptureRequestUsesArtifactCapForMultipart(t *testing.T) {
	server := New(Deps{MaxBodyBytes: 1 << 20, MaxArtifactBytes: 10 << 20})
	payload := bytes.Repeat([]byte{0xAB}, 2<<20)

	var body bytes.Buffer

	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("file", "big-receipt.jpg")
	if err != nil {
		t.Fatalf("create form file: %v", err)
	}
	if _, err = part.Write(payload); err != nil {
		t.Fatalf("write artifact: %v", err)
	}
	if err = writer.WriteField("kind", "image"); err != nil {
		t.Fatalf("write kind: %v", err)
	}
	if err = writer.Close(); err != nil {
		t.Fatalf("close form: %v", err)
	}

	request := httptest.NewRequest(http.MethodPost, "/api/captures", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	recorder := httptest.NewRecorder()

	parsed, ok := server.readCaptureRequest(t.Context(), recorder, request)
	if !ok {
		t.Fatalf("read capture failed: status=%d body=%s", recorder.Code, recorder.Body.String())
	}

	if parsed.Artifact == nil || !bytes.Equal(parsed.Artifact.Bytes, payload) {
		t.Fatalf("artifact was not read whole: got %d bytes", len(parsed.Artifact.Bytes))
	}
}

func TestReadCaptureRequestRejectsUnknownJSONField(t *testing.T) {
	server := New(Deps{MaxBodyBytes: 1 << 20, MaxArtifactBytes: 10 << 20})
	request := httptest.NewRequest(http.MethodPost, "/api/captures",
		strings.NewReader(`{"kind":"manual","raw_text":"coffee","mystery":true}`))
	request.Header.Set("Content-Type", "application/json")
	recorder := httptest.NewRecorder()

	server.CreateCapture(recorder, request)

	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", recorder.Code)
	}

	var body struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if body.Error.Code != "invalid_json" {
		t.Fatalf("code = %q, want invalid_json", body.Error.Code)
	}
}

func TestArtifactFitsRejectsAboveCap(t *testing.T) {
	server := New(Deps{MaxArtifactBytes: 16})
	recorder := httptest.NewRecorder()

	if server.artifactFits(recorder, captureRequest{
		Artifact: &extraction.Artifact{Bytes: make([]byte, 17)},
	}) {
		t.Fatal("artifact above the cap should be refused")
	}

	if recorder.Code != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, want 422", recorder.Code)
	}
}
