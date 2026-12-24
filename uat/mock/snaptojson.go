package main

import (
	"io"
	"net/http"
	"strings"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
)

const (
	snapsPath          = "/partner/v1/snaps"
	snapsDownPath      = "/partner/v1/down"
	snapsBrokenPath    = "/partner/v1/malformed"
	jobRef             = "fedcba9876543210fedcba9876543210"
	schemaRef          = "0123456789abcdef0123456789abcdef"
	keyPrefix          = "s2j_"
	truncatedReport    = `{"job_id":"fedcba9876543210fedcba9876543210","status":"COMPLETED","result":{"data":`
	snapsReportReady   = "EXECUTING"
	pollIntervalSecond = 5
)

type violation struct {
	Pointer string `json:"pointer"`
	Error   string `json:"error"`
}

type snapSchema struct {
	Key        string  `json:"key"`
	PresetCode *string `json:"preset_code"`
	SchemaID   string  `json:"schema_id"`
	Version    int     `json:"version"`
}

type snapResult struct {
	Data       map[string]string `json:"data"`
	Pages      any               `json:"pages"`
	Valid      bool              `json:"valid"`
	Violations []violation       `json:"violations"`
}

type snapReport struct {
	JobID               string      `json:"job_id"`
	Status              string      `json:"status"`
	Kind                string      `json:"kind"`
	Schema              *snapSchema `json:"schema"`
	Result              *snapResult `json:"result"`
	Error               any         `json:"error"`
	PollIntervalSeconds int         `json:"poll_interval_seconds"`
}

func registerSnapToJSON(mux *http.ServeMux) {
	mux.HandleFunc("POST "+snapsPath, handleSnaps)
	mux.HandleFunc("POST "+snapsDownPath, handleDown)
	mux.HandleFunc("POST "+snapsBrokenPath, handleBrokenSnaps)
}

func schemaReport() *snapSchema {
	return &snapSchema{Key: "default", PresetCode: nil, SchemaID: schemaRef, Version: 1}
}

func completedReport(jobID string) snapReport {
	return snapReport{
		JobID:  jobID,
		Status: "COMPLETED",
		Kind:   "schema",
		Schema: schemaReport(),
		Result: &snapResult{
			Data:       map[string]string{"total": "25000", "merchant": "KOPI KENANGAN"},
			Pages:      nil,
			Valid:      true,
			Violations: []violation{},
		},
		Error:               nil,
		PollIntervalSeconds: pollIntervalSecond,
	}
}

func handleSnaps(w http.ResponseWriter, r *http.Request) {
	if !strings.HasPrefix(r.Header.Get("Authorization"), keyPrefix) {
		httpx.WriteError(w, http.StatusUnauthorized, "invalid_credential", "credential is not usable")

		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxBody)

	//nolint:gosec // G120: r.Body is capped by the MaxBytesReader above.
	if err := r.ParseMultipartForm(maxMemory); err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_body", "request is invalid")

		return
	}

	if r.MultipartForm == nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_body", "request is invalid")

		return
	}

	if jobs := r.MultipartForm.Value["job_id"]; len(jobs) > 0 {
		if len(jobs) != 1 || len(r.MultipartForm.File) != 0 || len(r.MultipartForm.Value) != 1 ||
			len(jobs[0]) != 32 {
			httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_body", "request is invalid")

			return
		}

		httpx.WriteJSON(w, http.StatusOK, completedReport(jobs[0]))

		return
	}

	schemas := r.MultipartForm.Value["schema_id"]
	if len(schemas) != 1 || schemas[0] == "" {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_body", "request is invalid")

		return
	}

	if _, _, err := r.FormFile("file"); err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "invalid_body", "request is invalid")

		return
	}

	httpx.WriteJSON(w, http.StatusAccepted, snapReport{
		JobID:               jobRef,
		Status:              snapsReportReady,
		Kind:                "schema",
		Schema:              schemaReport(),
		Result:              nil,
		Error:               nil,
		PollIntervalSeconds: pollIntervalSecond,
	})
}

func handleBrokenSnaps(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", jsonType)
	_, _ = io.WriteString(w, truncatedReport)
}
