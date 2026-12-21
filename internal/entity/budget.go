package entity

import (
	"errors"
	"time"
)

var ErrInvalidBudget = errors.New("invalid budget")

type Budget struct {
	ID              int64
	Ref             string
	AccountRef      string
	AccountName     string
	AccountKind     string
	AccountArchived bool
	AmountMinor     int64
	Currency        string
	StartsOn        time.Time
	ArchivedAt      *time.Time
	CreatedAt       time.Time
}

type BudgetFilter struct {
	AccountRef      string
	IncludeArchived bool
}
