//nolint:testpackage // white-box test for the hidden healthcheck command and URL override
package cmd

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHealthcheckCommand(t *testing.T) {
	tests := []struct {
		name    string
		status  int
		wantErr bool
	}{
		{name: "healthy answers nil", status: http.StatusOK},
		{name: "unhealthy answers an error", status: http.StatusServiceUnavailable, wantErr: true},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(testCase.status)
			}))
			t.Cleanup(server.Close)

			previous := healthcheckURL
			healthcheckURL = server.URL

			t.Cleanup(func() { healthcheckURL = previous })

			command := healthcheckCommand()
			command.SetContext(t.Context())
			command.SetArgs(nil)

			err := command.Execute()
			if testCase.wantErr && err == nil {
				t.Fatal("expected an error, got nil")
			}

			if !testCase.wantErr && err != nil {
				t.Fatalf("healthcheck: %v", err)
			}
		})
	}
}
