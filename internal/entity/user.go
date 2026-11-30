package entity

import (
	"strings"
	"time"
	"unicode/utf8"
)

const nameMax = 80

// User is the one person this instance belongs to. The password lives here and
// not in the sealed settings row: settings are product configuration, a
// credential is not.
type User struct {
	ID                int64
	Ref               string
	Name              string
	PasswordHash      PasswordHash
	PasswordChangedAt time.Time
	CreatedAt         time.Time
}

func (u User) HasPassword() bool { return u.PasswordHash != "" }

// ValidateName is the one rule about the owner's display name: 1 to 80 characters after
// trimming. It identifies nobody, so nothing else depends on it.
func ValidateName(name string) error {
	trimmed := strings.TrimSpace(name)

	count := utf8.RuneCountInString(trimmed)
	if count == 0 || count > nameMax {
		return ErrNameRequired
	}

	return nil
}
