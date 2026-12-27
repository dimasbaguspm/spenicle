package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const (
	testBaseCurrency = "IDR"
	testTimezone     = "Asia/Jakarta"
)

func TestEverySettingsPayloadCarriesTheBaseCurrencyAndTheTimezone(t *testing.T) {
	appSettings := entity.Settings{BaseCurrency: testBaseCurrency, Timezone: testTimezone}

	cases := []struct {
		name    string
		payload any
	}{
		{
			name:    "GET /api/settings",
			payload: toSettingsResponse(appSettings, "Ucup", settingsCapabilities{}),
		},
		{
			name:    "POST /api/setup and POST /api/password",
			payload: toSettingsResponse(appSettings, "Ucup", settingsCapabilities{}),
		},
		{
			name:    "GET /api/meta settings block",
			payload: toSettingsResponse(appSettings, "Ucup", settingsCapabilities{}),
		},
		{
			name: "/api/bootstrap",
			payload: bootstrapResponse{
				BaseCurrency: appSettings.BaseCurrency,
				Timezone:     appSettings.Timezone,
			},
		},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			body, err := json.Marshal(testCase.payload)
			if err != nil {
				t.Fatalf("encode payload: %v", err)
			}

			var fields map[string]any
			if decodeErr := json.Unmarshal(body, &fields); decodeErr != nil {
				t.Fatalf("decode payload: %v", decodeErr)
			}

			if fields["base_currency"] != testBaseCurrency {
				t.Fatalf("base_currency = %v, want %q in %s", fields["base_currency"], testBaseCurrency, body)
			}

			if fields["timezone"] != testTimezone {
				t.Fatalf("timezone = %v, want %q in %s", fields["timezone"], testTimezone, body)
			}
		})
	}
}

func TestPatchSettingsRefusesTheBaseCurrency(t *testing.T) {
	cases := []struct {
		name   string
		body   string
		status int
		code   string
	}{
		{
			name:   "the base currency is not patchable",
			body:   `{"base_currency":"USD"}`,
			status: http.StatusBadRequest,
			code:   "invalid_json",
		},
		{
			name:   "the timezone is not patchable either",
			body:   `{"timezone":"America/New_York"}`,
			status: http.StatusBadRequest,
			code:   "invalid_json",
		},
		{
			name:   "an empty body has nothing to change",
			body:   `{}`,
			status: http.StatusUnprocessableEntity,
			code:   "empty_patch",
		},
		{
			name:   "trailing JSON is refused",
			body:   `{"name":"A"} {"name":"B"}`,
			status: http.StatusBadRequest,
			code:   "invalid_json",
		},
	}

	server := New(Deps{MaxBodyBytes: 1 << 20})

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodPatch, "/api/settings", strings.NewReader(testCase.body))
			recorder := httptest.NewRecorder()

			server.PatchSettings(recorder, request)

			if recorder.Code != testCase.status {
				t.Fatalf("status = %d, want %d", recorder.Code, testCase.status)
			}

			var answer struct {
				Error struct {
					Code string `json:"code"`
				} `json:"error"`
			}

			if err := json.Unmarshal(recorder.Body.Bytes(), &answer); err != nil {
				t.Fatalf("decode answer: %v", err)
			}

			if answer.Error.Code != testCase.code {
				t.Fatalf("code = %q, want %q", answer.Error.Code, testCase.code)
			}
		})
	}
}

func TestThePasswordChangeAnswersATokenOnlyWhenItWasAsked(t *testing.T) {
	appSettings := entity.Settings{BaseCurrency: testBaseCurrency, Timezone: testTimezone}

	cases := []struct {
		name  string
		token *tokenIssuedResponse
		want  bool
	}{
		{name: "a plain password change carries no credential", token: nil, want: false},
		{
			name:  "the wizard mints the browser credential in the same call",
			token: &tokenIssuedResponse{Token: "spl_0123456789abcdef0123456789abcdef"},
			want:  true,
		},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			body, err := json.Marshal(passwordChangeResponse{
				settingsResponse: toSettingsResponse(appSettings, "Ucup", settingsCapabilities{}),
				Token:            testCase.token,
			})
			if err != nil {
				t.Fatalf("encode payload: %v", err)
			}

			var fields map[string]any
			if decodeErr := json.Unmarshal(body, &fields); decodeErr != nil {
				t.Fatalf("decode payload: %v", decodeErr)
			}

			if _, ok := fields["token"]; ok != testCase.want {
				t.Fatalf("token present = %v, want %v in %s", ok, testCase.want, body)
			}

			// the settings block rides along either way: the client reads it before it signs in
			if fields["base_currency"] != testBaseCurrency {
				t.Fatalf("base_currency = %v, want %q in %s", fields["base_currency"], testBaseCurrency, body)
			}

			if _, ok := fields["password_must_change"]; ok {
				t.Fatalf("the gate is gone: password_must_change must not be published in %s", body)
			}
		})
	}
}
