package entity

import "time"

// Session is one signed-in device. The browser holds the plaintext credential in
// an HttpOnly cookie and the row keeps only its digest, so the stored table
// cannot be replayed. Several rows per user are normal: that is what makes the
// laptop and the phone work at the same time.
type Session struct {
	ID             int64
	Ref            string
	UserRef        string
	CredentialHash string
	UserAgent      string
	IP             string
	CreatedAt      time.Time
	LastUsedAt     *time.Time
	ExpiresAt      time.Time
	RevokedAt      *time.Time
}

// SessionFilter narrows the listing the way every other list route does: the limit is a
// page size and the cursor is the ref of the last row of the previous page.
type SessionFilter struct {
	Cursor string
	Limit  int
}

func (s Session) Active(now time.Time) bool {
	if s.RevokedAt != nil {
		return false
	}

	return !now.After(s.ExpiresAt)
}
