package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

type Config struct {
	Path         string
	MaxOpenConns int
	MaxIdleConns int
}

const (
	dataDirPerm  = 0o700
	dbFilePerm   = 0o600
	maxOpenConns = 4
	maxIdleConns = 2

	openAttempts = 10
	openBackoff  = 200 * time.Millisecond
)

const (
	sqliteBusy   = 5
	sqliteLocked = 6
)

func pickMax(want, fallback int) int {
	if want > 0 {
		return want
	}

	return fallback
}

func Open(ctx context.Context, cfg Config) (*sql.DB, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.Open")
	defer endSpan()

	dir := filepath.Dir(cfg.Path)
	if err := os.MkdirAll(dir, dataDirPerm); err != nil {
		return nil, fmt.Errorf("create data dir: %w", err)
	}

	if err := os.Chmod(dir, dataDirPerm); err != nil {
		return nil, fmt.Errorf("secure data dir: %w", err)
	}

	if err := ensureDatabaseFile(cfg.Path); err != nil {
		return nil, err
	}

	dsn := "file:" + url.PathEscape(cfg.Path) +
		"?_pragma=busy_timeout(5000)" +
		"&_pragma=journal_mode(WAL)" +
		"&_pragma=foreign_keys(1)" +
		"&_pragma=synchronous(FULL)" +
		"&_txlock=immediate"

	db, err := openWithRetry(ctx, dsn, cfg)
	if err != nil {
		return nil, err
	}

	if err := tightenDatabaseFiles(cfg.Path); err != nil {
		_ = db.Close()

		return nil, err
	}

	return db, nil
}

func ensureDatabaseFile(path string) error {
	file, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR, dbFilePerm)
	if err != nil {
		return fmt.Errorf("create database file: %w", err)
	}

	if err := file.Chmod(dbFilePerm); err != nil {
		_ = file.Close()

		return fmt.Errorf("secure database file: %w", err)
	}

	if err := file.Close(); err != nil {
		return fmt.Errorf("close database file: %w", err)
	}

	return nil
}

func tightenDatabaseFiles(path string) error {
	for _, candidate := range []string{path, path + "-wal", path + "-shm"} {
		if err := os.Chmod(candidate, dbFilePerm); err != nil {
			if errors.Is(err, os.ErrNotExist) {
				continue
			}

			return fmt.Errorf("secure database file %s: %w", candidate, err)
		}
	}

	return nil
}

func openWithRetry(ctx context.Context, dsn string, cfg Config) (*sql.DB, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.OpenWithRetry")
	defer endSpan()

	var locked error

	for attempt := range openAttempts {
		if attempt > 0 {
			timer := time.NewTimer(openBackoff)

			select {
			case <-ctx.Done():
				timer.Stop()

				return nil, fmt.Errorf("open sqlite: %w", ctx.Err())
			case <-timer.C:
			}
		}

		db, err := connect(ctx, dsn, cfg)
		if err == nil {
			return db, nil
		}

		if !isLocked(err) {
			return nil, err
		}

		telemetry.RecordSQLiteLocked(ctx, telemetry.OperationOpen)

		locked = err
	}

	return nil, fmt.Errorf("sqlite stayed locked after %d attempts: %w", openAttempts, locked)
}

func connect(ctx context.Context, dsn string, cfg Config) (*sql.DB, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.Connect")
	defer endSpan()

	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}

	db.SetMaxOpenConns(pickMax(cfg.MaxOpenConns, maxOpenConns))
	db.SetMaxIdleConns(pickMax(cfg.MaxIdleConns, maxIdleConns))

	if err := db.PingContext(ctx); err != nil {
		_ = db.Close()

		return nil, fmt.Errorf("ping sqlite: %w", err)
	}

	return db, nil
}

type sqliteCoder interface{ Code() int }

func isLocked(err error) bool {
	var coder sqliteCoder

	if !errors.As(err, &coder) {
		return false
	}

	return coder.Code() == sqliteBusy || coder.Code() == sqliteLocked
}
