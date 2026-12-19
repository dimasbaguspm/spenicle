package filestore

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

const (
	partSuffix   = ".part"
	partDirPerm  = 0o700
	partFilePerm = 0o600
)

type Parts struct{ dir string }

func NewParts(dir string) (*Parts, error) {
	if strings.TrimSpace(dir) == "" {
		return nil, errors.New("part store needs a directory")
	}

	if err := os.MkdirAll(dir, partDirPerm); err != nil {
		return nil, fmt.Errorf("create import dir: %w", err)
	}

	if err := os.Chmod(dir, partDirPerm); err != nil {
		return nil, fmt.Errorf("secure import dir: %w", err)
	}

	return &Parts{dir: dir}, nil
}

func (p *Parts) Append(ctx context.Context, key string, chunk []byte) (int64, error) {
	_, endSpan := telemetry.StartSpan(ctx, "Filestore.Append")
	defer endSpan()

	path := p.resolve(key)

	file, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|os.O_APPEND, partFilePerm)
	if err != nil {
		return 0, fmt.Errorf("open import part: %w", err)
	}

	written, writeErr := file.Write(chunk)
	if writeErr != nil {
		_ = file.Close()

		return 0, fmt.Errorf("append import part: %w", writeErr)
	}

	if written != len(chunk) {
		_ = file.Close()

		return 0, fmt.Errorf("append import part: %w", io.ErrShortWrite)
	}

	if closeErr := file.Close(); closeErr != nil {
		return 0, fmt.Errorf("close import part: %w", closeErr)
	}

	info, err := os.Stat(path)
	if err != nil {
		return 0, fmt.Errorf("stat import part: %w", err)
	}

	return info.Size(), nil
}

func (p *Parts) Read(ctx context.Context, key string) ([]byte, error) {
	_, endSpan := telemetry.StartSpan(ctx, "Filestore.ReadPart")
	defer endSpan()

	path := p.resolve(key)

	body, err := os.ReadFile(path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, fmt.Errorf("%w: import part %s", ErrNotFound, key)
		}

		return nil, fmt.Errorf("read import part: %w", err)
	}

	return body, nil
}

func (p *Parts) Open(ctx context.Context, key string) (io.ReadCloser, error) {
	_, endSpan := telemetry.StartSpan(ctx, "Filestore.OpenPart")
	defer endSpan()

	path := p.resolve(key)

	file, err := os.Open(path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, fmt.Errorf("%w: import part %s", ErrNotFound, key)
		}

		return nil, fmt.Errorf("open import part: %w", err)
	}

	return file, nil
}

func (p *Parts) Remove(ctx context.Context, key string) error {
	_, endSpan := telemetry.StartSpan(ctx, "Filestore.RemovePart")
	defer endSpan()

	path := p.resolve(key)

	removeErr := os.Remove(path)
	if removeErr != nil && !errors.Is(removeErr, os.ErrNotExist) {
		return fmt.Errorf("remove import part: %w", removeErr)
	}

	return nil
}

func (p *Parts) Truncate(ctx context.Context, key string, size int64) error {
	_, endSpan := telemetry.StartSpan(ctx, "Filestore.TruncatePart")
	defer endSpan()

	if size < 0 {
		return fmt.Errorf("truncate import part %s: negative size %d", key, size)
	}

	path := p.resolve(key)

	info, statErr := os.Stat(path)
	if errors.Is(statErr, os.ErrNotExist) {
		if size == 0 {
			return nil
		}

		return fmt.Errorf("%w: import part %s", ErrNotFound, key)
	}

	if statErr != nil {
		return fmt.Errorf("stat import part: %w", statErr)
	}

	if info.Size() < size {
		return fmt.Errorf("truncate import part %s: file has %d bytes, want %d",
			key, info.Size(), size)
	}

	if err := os.Truncate(path, size); err != nil {
		return fmt.Errorf("truncate import part: %w", err)
	}

	return nil
}

func (p *Parts) resolve(key string) string {
	hashed := p.path(key)
	if _, err := os.Stat(hashed); err == nil || !errors.Is(err, os.ErrNotExist) {
		return hashed
	}

	legacy := filepath.Join(p.dir, safeKey(key)+partSuffix)
	if _, err := os.Stat(legacy); err == nil || !errors.Is(err, os.ErrNotExist) {
		return legacy
	}

	return hashed
}

func safeKey(key string) string {
	safe := strings.Map(func(char rune) rune {
		switch {
		case char >= 'a' && char <= 'z':
			return char
		case char >= 'A' && char <= 'Z':
			return char
		case char >= '0' && char <= '9':
			return char
		case char == '-', char == '_', char == '.':
			return char
		default:
			return '_'
		}
	}, key)

	if safe == "" {
		return "_"
	}

	return safe
}

func (p *Parts) path(key string) string {
	sum := sha256.Sum256([]byte(key))

	return filepath.Join(p.dir, hex.EncodeToString(sum[:])+partSuffix)
}
