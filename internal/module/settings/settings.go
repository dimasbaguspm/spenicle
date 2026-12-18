// Package settings owns the in-app configuration: one sealed JSON row decoded into
// entity.Settings. The environment holds infrastructure; this holds product
// decisions, because those change while the process is running. The password is
// not here: a credential belongs to module/auth.
//
// This file is the package's contract; service.go implements it.
package settings

import (
	"context"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type Contract interface {
	Load(ctx context.Context) (entity.Settings, error)
	BaseCurrency(ctx context.Context) (string, error)
	EnsureInitial(ctx context.Context, timezone string) (entity.Settings, bool, error)
	MigratePassword(ctx context.Context) (entity.PasswordHash, bool, error)
	Setup(
		ctx context.Context,
		name, password, code string,
		accounts []entity.OpeningAccount,
	) (entity.Settings, error)
	LoadSnapToJSON(ctx context.Context) (entity.SnapToJSON, error)
	SaveSnapToJSON(ctx context.Context, config entity.SnapToJSON) (entity.SnapToJSON, error)
	ClearSnapToJSON(ctx context.Context) error
}
