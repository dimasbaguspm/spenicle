// Package iconstore keeps uploaded entity icons on the local data directory, content-addressed
// by their SHA-256 so a repeated upload is the same file and an unused icon never changes name.
package iconstore

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

const dirPermission = 0o700

var ErrNotFound = errors.New("icon not found")

type Store struct {
	dir string
}

func New(dir string) (*Store, error) {
	if err := os.MkdirAll(dir, dirPermission); err != nil {
		return nil, fmt.Errorf("icon dir: %w", err)
	}

	if err := os.Chmod(dir, dirPermission); err != nil {
		return nil, fmt.Errorf("secure icon dir: %w", err)
	}

	return &Store{dir: dir}, nil
}

func (s *Store) Put(ctx context.Context, hash string, data []byte) error {
	_, endSpan := telemetry.StartSpan(ctx, "Repository.IconStore.Put")
	defer endSpan()

	path := s.pathOf(hash)
	if _, err := os.Stat(path); err == nil {
		return nil
	}

	if err := os.MkdirAll(filepath.Dir(path), dirPermission); err != nil {
		return fmt.Errorf("icon dir: %w", err)
	}

	temp, err := os.CreateTemp(filepath.Dir(path), hash+".tmp-*")
	if err != nil {
		return fmt.Errorf("icon temp: %w", err)
	}

	name := temp.Name()
	if _, err = temp.Write(data); err != nil {
		_ = temp.Close()
		_ = os.Remove(name)

		return fmt.Errorf("icon write: %w", err)
	}

	if err = temp.Close(); err != nil {
		_ = os.Remove(name)

		return fmt.Errorf("icon close: %w", err)
	}

	if err = os.Rename(name, path); err != nil {
		_ = os.Remove(name)

		return fmt.Errorf("icon rename: %w", err)
	}

	return nil
}

func (s *Store) Open(ctx context.Context, hash string) ([]byte, error) {
	_, endSpan := telemetry.StartSpan(ctx, "Repository.IconStore.Open")
	defer endSpan()

	data, err := os.ReadFile(s.pathOf(hash))
	if errors.Is(err, os.ErrNotExist) {
		return nil, ErrNotFound
	}

	if err != nil {
		return nil, fmt.Errorf("icon read: %w", err)
	}

	return data, nil
}

func (s *Store) pathOf(hash string) string {
	return filepath.Join(s.dir, hash[:2], hash)
}
