// Package auth owns the two things that prove who is calling: the owner's
// password and the per-device sessions a browser keeps. A password is verified
// once and then answered by a session cookie; the password itself never travels
// on a request again. This file is the package's contract; service.go implements
// it.
package auth

import (
	"context"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const (
	// CookieName is the browser credential. It is HttpOnly, so no script can
	// read it, and it is the only place a session credential is ever written.
	CookieName = "spenicle_session"

	// SessionTTL is how long a device stays signed in without being used. Seen
	// devices slide forward, so a ledger you open weekly never asks again.
	SessionTTL = 90 * 24 * time.Hour

	// TouchInterval is how stale last_used_at must be before a request rewrites
	// it: a write per request would take the SQLite write lock on every page.
	TouchInterval = 5 * time.Minute
)

type Store interface {
	User(ctx context.Context) (entity.User, bool, error)
	CreateUser(ctx context.Context, user entity.User) (entity.User, error)
	SetUserPassword(ctx context.Context, hash entity.PasswordHash, at time.Time) (entity.User, error)
	SetUserName(ctx context.Context, name, at string) (entity.User, error)
	InsertSession(ctx context.Context, session entity.Session) (entity.Session, error)
	SessionByDigest(ctx context.Context, digest string) (entity.Session, bool, error)
	ListSessions(ctx context.Context, filter entity.SessionFilter) ([]entity.Session, error)
	TouchSession(ctx context.Context, ref string, at, expiresAt time.Time) error
	RevokeSession(ctx context.Context, ref string, at time.Time) (entity.Session, bool, error)
	RevokeSessions(ctx context.Context, userRef string, at time.Time) (int, error)
}

// Digestor keys a session credential under APP_SECRET, so the row cannot be
// replayed as a credential.
type Digestor interface {
	Digest(plain string) string
}

type TimeSource interface{ Now() time.Time }

// Device is what a session row remembers about where it came from.
type Device struct {
	UserAgent string
	IP        string
}

// Owner is the password side: there is one row, and a change to it is a change to
// who may sign in at all.
type Owner interface {
	HasUser(ctx context.Context) (bool, error)
	Authenticate(ctx context.Context, password string) (entity.User, error)
	EnsureUser(ctx context.Context, password string) (entity.User, bool, error)
	AdoptLegacyPassword(ctx context.Context, hash entity.PasswordHash) (entity.User, bool, error)
	SetPassword(ctx context.Context, current, next string) (entity.User, error)
	User(ctx context.Context) (entity.User, bool, error)
	SetName(ctx context.Context, name string) (entity.User, error)
}

// Verification is what a cookie answered: the session when it is live, and whether
// this request slid its expiry so the browser cookie has to move with it.
type Verification struct {
	Session   entity.Session
	Found     bool
	Refreshed bool
}

// Sessions is the device side: one row per signed-in browser, each revokable on
// its own.
type Sessions interface {
	SignIn(ctx context.Context, password string, device Device) (entity.Session, string, error)
	Issue(ctx context.Context, device Device) (entity.Session, string, error)
	Verify(ctx context.Context, credential string) (Verification, error)
	List(ctx context.Context, filter entity.SessionFilter) ([]entity.Session, error)
	Revoke(ctx context.Context, ref string) (entity.Session, error)
	RevokeAll(ctx context.Context) (int, error)
}
