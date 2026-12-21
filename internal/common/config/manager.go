package config

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/logging"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/auth"
)

const (
	DefaultDatabase  = "default"
	DatabasesDirName = "databases"
)

type runtime struct {
	cfg           entity.AppConfig
	logger        *logging.Logger
	startedAt     time.Time
	stopTelemetry func(context.Context) error
}

type bootOptions struct {
	ensureOwner bool
	fresh       *freshDatabase
}

type freshDatabase struct {
	BaseCurrency string
	Timezone     string
}

// Manager owns every database in one running process. The default database keeps the legacy
// data tree and its owner credentials; each named database is a full independent data tree
// under ./data/databases/<name>, and only the owner password/name and sign-in are shared.
type Manager struct {
	rt             *runtime
	serviceName    string
	defaultProcess *Process
	mu             sync.Mutex
	processes      map[string]*Process
}

func startRuntime(ctx context.Context, serviceName string) (*runtime, error) {
	startedAt := time.Now().UTC()

	if strings.TrimSpace(serviceName) == "" {
		return nil, errors.New("service name is required")
	}

	cfg, err := Load(ctx)
	if err != nil {
		return nil, err
	}

	cfg.ServiceName = serviceName

	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})))

	stopTelemetry, err := telemetry.Setup(ctx, telemetry.Config{
		ServiceName: cfg.ServiceName,
		Version:     Version,
		Endpoint:    cfg.OTLPEndpoint,
	})
	if err != nil {
		return nil, fmt.Errorf("telemetry: %w", err)
	}

	return &runtime{
		cfg:           cfg,
		logger:        logging.New(telemetry.CurrentComponent()),
		startedAt:     startedAt,
		stopTelemetry: stopTelemetry,
	}, nil
}

func StartManager(ctx context.Context, serviceName string) (*Manager, error) {
	rt, err := startRuntime(ctx, serviceName)
	if err != nil {
		return nil, err
	}

	manager := &Manager{
		rt:          rt,
		serviceName: serviceName,
		processes:   map[string]*Process{},
	}

	process, err := boot(ctx, rt.cfg, rt.logger, bootOptions{ensureOwner: true})
	if err != nil {
		flushTelemetry(ctx, rt.logger, rt.cfg.TelemetryShutdownTimeout, rt.stopTelemetry)

		return nil, err
	}

	process.StartedAt = rt.startedAt
	process.Database = DefaultDatabase

	if err := process.recordStart(ctx, serviceName); err != nil {
		process.Close(ctx)
		flushTelemetry(ctx, rt.logger, rt.cfg.TelemetryShutdownTimeout, rt.stopTelemetry)

		return nil, err
	}

	process.stopTelemetry = nil
	manager.defaultProcess = process
	manager.processes[DefaultDatabase] = process

	return manager, nil
}

func (m *Manager) DefaultProcess() *Process { return m.defaultProcess }

func (m *Manager) Close(ctx context.Context) {
	m.mu.Lock()

	names := make([]string, 0, len(m.processes))
	for name := range m.processes {
		names = append(names, name)
	}

	sort.Sort(sort.Reverse(sort.StringSlice(names)))

	processes := make([]*Process, 0, len(names))
	for _, name := range names {
		processes = append(processes, m.processes[name])
	}

	m.processes = map[string]*Process{}

	m.mu.Unlock()

	for _, process := range processes {
		process.Close(ctx)
	}

	flushTelemetry(ctx, m.rt.logger, m.rt.cfg.TelemetryShutdownTimeout, m.rt.stopTelemetry)
}

// Resolve turns a requested database slug into one this instance actually has, falling back to
// the default database for a missing, removed or malformed cookie.
func (m *Manager) Resolve(name string) string {
	slug, ok := databaseSlug(name)
	if !ok || slug == DefaultDatabase {
		return DefaultDatabase
	}

	if !databaseExists(m.defaultProcess.Cfg, slug) {
		return DefaultDatabase
	}

	return slug
}

func (m *Manager) List(_ context.Context) ([]string, error) {
	dir := filepath.Join(m.defaultProcess.Cfg.DataDir, DatabasesDirName)

	entries, err := os.ReadDir(dir)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return []string{DefaultDatabase}, nil
		}

		return nil, fmt.Errorf("list databases: %w", err)
	}

	extra := make([]string, 0, len(entries))

	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}

		slug, ok := databaseSlug(entry.Name())
		if !ok || slug == DefaultDatabase {
			continue
		}

		if databaseExists(m.defaultProcess.Cfg, slug) {
			extra = append(extra, slug)
		}
	}

	sort.Strings(extra)

	names := make([]string, 0, 1+len(extra))
	names = append(names, DefaultDatabase)

	return append(names, extra...), nil
}

func (m *Manager) Exists(_ context.Context, name string) (bool, error) {
	slug, ok := databaseSlug(name)
	if !ok {
		return false, nil
	}

	return databaseExists(m.defaultProcess.Cfg, slug), nil
}

// Process answers the booted process for a database, opening an existing database lazily.
func (m *Manager) Process(ctx context.Context, name string) (*Process, error) {
	slug, err := normalizeDatabaseName(name)
	if err != nil {
		return nil, err
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	if process, ok := m.processes[slug]; ok {
		return process, nil
	}

	if !databaseExists(m.defaultProcess.Cfg, slug) {
		return nil, entity.ErrDatabaseNotFound
	}

	cfg := m.databaseConfig(slug)

	process, err := boot(ctx, cfg, m.rt.logger, bootOptions{})
	if err != nil {
		return nil, err
	}

	process.StartedAt = time.Now().UTC()
	process.Database = slug
	process.stopTelemetry = nil

	if slug != DefaultDatabase {
		if mirrorErr := m.mirrorOwner(ctx, m.defaultProcess, process); mirrorErr != nil {
			process.Close(ctx)

			return nil, fmt.Errorf("sync owner: %w", mirrorErr)
		}
	}

	if recordErr := process.recordStart(ctx, m.serviceName); recordErr != nil {
		process.Close(ctx)

		return nil, recordErr
	}

	m.processes[slug] = process

	return process, nil
}

// Create initializes a fresh named database with its own ledger, settings and files, then copies
// the shared owner so the same password opens it.
func (m *Manager) Create(
	ctx context.Context,
	name, baseCurrency, timezone string,
) error {
	slug, err := normalizeDatabaseName(name)
	if err != nil {
		return err
	}

	if slug == DefaultDatabase {
		return entity.ErrDatabaseExists
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	dir := databaseDir(m.defaultProcess.Cfg, slug)

	if _, statErr := os.Stat(dir); statErr == nil {
		return entity.ErrDatabaseExists
	} else if !errors.Is(statErr, os.ErrNotExist) {
		return fmt.Errorf("database dir: %w", statErr)
	}

	return m.createProcess(ctx, slug, dir, baseCurrency, timezone)
}

// IssueSession opens a session inside the target database with a fresh credential; the switch
// handler puts it in this browser's cookie after revoking the old database's session.
func (m *Manager) IssueSession(ctx context.Context, name string, device auth.Device) (string, error) {
	process, err := m.Process(ctx, name)
	if err != nil {
		return "", err
	}

	_, credential, err := process.Auth.Issue(ctx, device)
	if err != nil {
		return "", err
	}

	return credential, nil
}

func (m *Manager) SyncPassword(ctx context.Context, skipName string, hash entity.PasswordHash) error {
	skip, _ := normalizeDatabaseName(skipName)

	names, err := m.List(ctx)
	if err != nil {
		return err
	}

	for _, name := range names {
		if name == skip {
			continue
		}

		process, openErr := m.Process(ctx, name)
		if openErr != nil {
			return openErr
		}

		if _, syncErr := process.Auth.SyncPassword(ctx, hash); syncErr != nil {
			return syncErr
		}
	}

	return nil
}

func (m *Manager) SyncName(ctx context.Context, skipName, name string) error {
	skip, _ := normalizeDatabaseName(skipName)

	names, err := m.List(ctx)
	if err != nil {
		return err
	}

	for _, database := range names {
		if database == skip {
			continue
		}

		process, openErr := m.Process(ctx, database)
		if openErr != nil {
			return openErr
		}

		if _, syncErr := process.Auth.SetName(ctx, name); syncErr != nil {
			return syncErr
		}
	}

	return nil
}

func (m *Manager) databaseConfig(slug string) entity.AppConfig {
	base := m.defaultProcess.Cfg
	if slug == DefaultDatabase {
		return base
	}

	dir := databaseDir(base, slug)
	cfg := base
	cfg.DataDir = dir
	cfg.DBPath = filepath.Join(dir, DefaultDBFile)
	cfg.ArtifactDir = filepath.Join(dir, DefaultArtifactDirName)
	cfg.IconDir = filepath.Join(dir, DefaultIconDirName)
	cfg.ExportDir = filepath.Join(dir, DefaultExportDirName)

	return cfg
}

func (m *Manager) createProcess(
	ctx context.Context,
	slug, dir, baseCurrency, timezone string,
) error {
	base := m.defaultProcess.Cfg

	timezone = strings.TrimSpace(timezone)
	if timezone == "" {
		timezone = strings.TrimSpace(base.Timezone)
	}

	if timezone == "" {
		timezone = entity.DefaultTimezone
	}

	baseCurrency = strings.ToUpper(strings.TrimSpace(baseCurrency))
	if baseCurrency == "" {
		baseCurrency = m.defaultProcess.BaseCurrency
	}

	cfg := m.databaseConfig(slug)
	cfg.Timezone = timezone

	process, err := boot(ctx, cfg, m.rt.logger, bootOptions{
		fresh: &freshDatabase{BaseCurrency: baseCurrency, Timezone: timezone},
	})
	if err != nil {
		_ = os.RemoveAll(dir)

		return err
	}

	process.StartedAt = time.Now().UTC()
	process.Database = slug
	process.stopTelemetry = nil

	if mirrorErr := m.mirrorOwner(ctx, m.defaultProcess, process); mirrorErr != nil {
		process.Close(ctx)

		_ = os.RemoveAll(dir)

		return fmt.Errorf("copy owner: %w", mirrorErr)
	}

	if recordErr := process.recordStart(ctx, m.serviceName); recordErr != nil {
		process.Close(ctx)

		_ = os.RemoveAll(dir)

		return recordErr
	}

	m.processes[slug] = process

	return nil
}

func (m *Manager) mirrorOwner(ctx context.Context, from, to *Process) error {
	src, found, err := from.Auth.User(ctx)
	if err != nil || !found {
		return err
	}

	dst, dstFound, err := to.Auth.User(ctx)
	if err != nil {
		return err
	}

	if !dstFound {
		_, createErr := to.Store.CreateUser(ctx, entity.User{
			Ref:               src.Ref,
			Name:              src.Name,
			PasswordHash:      src.PasswordHash,
			PasswordChangedAt: src.PasswordChangedAt,
			CreatedAt:         src.CreatedAt,
		})

		return createErr
	}

	if dst.PasswordHash != src.PasswordHash {
		if _, syncErr := to.Auth.SyncPassword(ctx, src.PasswordHash); syncErr != nil {
			return syncErr
		}

		dst, _, err = to.Auth.User(ctx)
		if err != nil {
			return err
		}
	}

	if dst.Name != src.Name {
		if _, nameErr := to.Auth.SetName(ctx, src.Name); nameErr != nil {
			return nameErr
		}
	}

	return nil
}

func databaseSlug(name string) (string, bool) {
	slug := strings.ToLower(strings.TrimSpace(name))
	if len(slug) < 2 || len(slug) > 32 {
		return "", false
	}

	for _, char := range slug {
		if (char < 'a' || char > 'z') && (char < '0' || char > '9') {
			return "", false
		}
	}

	return slug, true
}

func normalizeDatabaseName(name string) (string, error) {
	slug, ok := databaseSlug(name)
	if !ok {
		return "", entity.ErrInvalidDatabaseName
	}

	return slug, nil
}

func databaseDir(base entity.AppConfig, slug string) string {
	return filepath.Join(base.DataDir, DatabasesDirName, slug)
}

func databaseExists(base entity.AppConfig, slug string) bool {
	if slug == DefaultDatabase {
		return true
	}

	info, err := os.Stat(filepath.Join(databaseDir(base, slug), DefaultDBFile))

	return err == nil && !info.IsDir()
}
