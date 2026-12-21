package cmd

import (
	"fmt"
	"net/http"
	"time"

	"github.com/spf13/cobra"
)

const healthcheckTimeout = 2 * time.Second

//nolint:gochecknoglobals // overridden by the command test
var healthcheckURL = "http://127.0.0.1:8080/healthz"

func healthcheckCommand() *cobra.Command {
	return &cobra.Command{
		Use:    "healthcheck",
		Short:  "Probe the local /healthz endpoint for the container healthcheck",
		Args:   cobra.NoArgs,
		Hidden: true,
		RunE:   runHealthcheck,
	}
}

func runHealthcheck(cmd *cobra.Command, _ []string) error {
	request, err := http.NewRequestWithContext(cmd.Context(), http.MethodGet, healthcheckURL, http.NoBody)
	if err != nil {
		return fmt.Errorf("healthcheck request: %w", err)
	}

	client := &http.Client{Timeout: healthcheckTimeout}

	response, err := client.Do(request)
	if err != nil {
		return fmt.Errorf("healthcheck: %w", err)
	}

	defer func() { _ = response.Body.Close() }()

	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("healthcheck: /healthz answered %s", response.Status)
	}

	return nil
}
