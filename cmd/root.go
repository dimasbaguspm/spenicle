// Package cmd is the command layer: the entry point the binary exposes and the
// commands it mounts. Each command lives next to the code it wires.
package cmd

import (
	"context"
	"fmt"
	"os"
	"os/signal"
	"sync"
	"syscall"

	"github.com/spf13/cobra"

	httpcmd "github.com/dimasbaguspm/spenicle/cmd/http"
	workercmd "github.com/dimasbaguspm/spenicle/cmd/worker"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

const allServiceName = "spenicle"

func Execute() int {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	if err := root().ExecuteContext(ctx); err != nil {
		return 1
	}

	return 0
}

func root() *cobra.Command {
	command := &cobra.Command{
		Use:   "spenicle",
		Short: "Self-hosted, single-user expense tracker",
	}

	command.AddCommand(httpcmd.Command(), workercmd.Command(), allCommand(), healthcheckCommand())

	return command
}

func allCommand() *cobra.Command {
	return &cobra.Command{
		Use:    "all",
		Short:  "Run the API and the worker in one process (local development only)",
		Args:   cobra.NoArgs,
		Hidden: true,
		RunE:   runAll,
	}
}

func runAll(cmd *cobra.Command, _ []string) error {
	ctx := cmd.Context()

	telemetry.SetIdentity(allServiceName, config.Version, telemetry.ComponentHTTP)

	manager, err := config.StartManager(ctx, allServiceName)
	if err != nil {
		return err
	}

	defer manager.Close(ctx)

	handler, err := httpcmd.Handler(ctx, manager)
	if err != nil {
		return fmt.Errorf("api: %w", err)
	}

	var running sync.WaitGroup

	running.Add(1)

	go func() {
		defer running.Done()

		workercmd.ServeManager(ctx, manager)
	}()

	listenErr := httpcmd.Serve(ctx, manager.DefaultProcess(), handler)

	running.Wait()

	return fmt.Errorf("listen: %w", listenErr)
}
