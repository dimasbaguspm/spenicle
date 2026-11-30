package sqlite

import (
	"context"
	"fmt"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
)

// jobQueue is one table of deferred work: a row that moves queued → running →
// ready|failed, always by compare-and-swap on the state the caller believed it was
// in. Two processes therefore cannot both claim one job, and a job a crash left
// running can be put back without racing the worker that was holding it.
type jobQueue struct {
	table   string
	queued  string
	running string
}

var importDrafts = jobQueue{
	table:   "import_batches",
	queued:  constant.ImportStatusDraft,
	running: constant.ImportStatusCommitting,
}

var exportJobs = jobQueue{
	table:   "exports",
	queued:  constant.ExportStatusQueued,
	running: constant.ExportStatusRunning,
}

// claim takes a queued job for this process, stamping when it started.
func (q jobQueue) claim(ctx context.Context, exec sqlExecer, ref string, at time.Time) (bool, error) {
	return affectedOne(ctx, exec, fmt.Sprintf(
		`UPDATE %s SET status = ?, started_at = ? WHERE ref = ? AND status = ?`, q.table),
		q.running, at.UTC().Format(constant.TimestampLayout), ref, q.queued)
}

// enter moves a job from one state to the next, for the tables that carry no start
// stamp: the import draft is claimed by flipping it out of `draft`, nothing else.
func (q jobQueue) enter(ctx context.Context, exec sqlExecer, from, to, ref string) (bool, error) {
	return affectedOne(ctx, exec, fmt.Sprintf(
		`UPDATE %s SET status = ? WHERE ref = ? AND status = ?`, q.table), to, ref, from)
}

// requeue puts a running job back, clearing the start stamp so the next claim is a
// fresh one. It is what a restart does to work the dead process was holding.
func (q jobQueue) requeue(ctx context.Context, exec sqlExecer, ref string) (bool, error) {
	return affectedOne(ctx, exec, fmt.Sprintf(
		`UPDATE %s SET status = ?, started_at = NULL WHERE ref = ? AND status = ?`, q.table),
		q.queued, ref, q.running)
}

// fail closes a running job with the reason it stopped. The row keeps its evidence: a
// failed job is a fact the journal and the listing both report.
func (q jobQueue) fail(
	ctx context.Context,
	exec sqlExecer,
	ref, message string,
	at time.Time,
	failed string,
) error {
	if _, err := affectedOne(ctx, exec, fmt.Sprintf(
		`UPDATE %s SET status = ?, error_message = ?, finished_at = ? WHERE ref = ? AND status = ?`,
		q.table),
		failed, message, at.UTC().Format(constant.TimestampLayout), ref, q.running); err != nil {
		return err
	}

	return nil
}

// affectedOne answers whether the row was in the state the caller expected. A false
// result is not an error: it means another process got there first.
func affectedOne(
	ctx context.Context,
	exec sqlExecer,
	query string,
	args ...any,
) (bool, error) {
	res, err := exec.ExecContext(ctx, query, args...)
	if err != nil {
		return false, fmt.Errorf("update job: %w", err)
	}

	affected, err := res.RowsAffected()
	if err != nil {
		return false, fmt.Errorf("affected rows: %w", err)
	}

	return affected > 0, nil
}
