package entity

import "time"

// User is the one person this instance belongs to. The password lives here and
// not in the sealed settings row: settings are product configuration, a
// credential is not.
type User struct {
	ID                int64
	Ref               string
	PasswordHash      PasswordHash
	PasswordChangedAt time.Time
	CreatedAt         time.Time
}

func (u User) HasPassword() bool { return u.PasswordHash != "" }
