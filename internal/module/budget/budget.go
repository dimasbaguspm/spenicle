// Package budget owns monthly category limits. A budget never moves money: its
// spent and left figures are derived from postings on every read, and editing an
// amount writes a new version so completed months keep the amount that was in force.
package budget

import (
	"context"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type Store interface {
	CreateBudget(ctx context.Context, budget entity.Budget) (entity.Budget, error)
	BudgetByRef(ctx context.Context, ref string) (entity.Budget, bool, error)
	ListBudgetVersions(ctx context.Context, accountRef string) ([]entity.Budget, error)
	ReplaceBudget(
		ctx context.Context,
		current entity.Budget,
		next entity.Budget,
		at time.Time,
	) (entity.Budget, error)
	ArchiveBudget(ctx context.Context, ref string, at time.Time) (entity.Budget, bool, error)
}

type Accounts interface {
	AccountByRef(ctx context.Context, ref string) (entity.Account, bool, error)
}

type Spending interface {
	CategoryTotals(
		ctx context.Context,
		filter entity.AnalyticsFilter,
		kind string,
	) ([]entity.CategoryTotal, error)
	CategoryTotalsByMonth(
		ctx context.Context,
		filter entity.AnalyticsFilter,
		kind string,
	) ([]entity.CategoryMonthlyTotal, error)
}

type Settings interface {
	BaseCurrency(ctx context.Context) (string, error)
}

type TimeSource interface{ Now() time.Time }

type Contract interface {
	List(ctx context.Context, month time.Time, includeArchived bool) ([]Summary, error)
	Detail(ctx context.Context, ref string, months int) (Detail, error)
	Create(ctx context.Context, in CreateInput) (Summary, error)
	Patch(ctx context.Context, ref string, in PatchInput) (Summary, error)
}

type CreateInput struct {
	AccountRef  string
	AmountMinor int64
	StartsOn    time.Time
}

type PatchInput struct {
	AmountMinor *int64
	Archived    *bool
}

type Summary struct {
	Ref              string
	AccountRef       string
	AccountName      string
	CategoryArchived bool
	BudgetedMinor    int64
	Currency         string
	StartsOn         time.Time
	Archived         bool
	CreatedAt        time.Time
	PeriodFrom       time.Time
	PeriodTo         time.Time
	SpentMinor       int64
	LeftMinor        int64
	Pct              int64
}

type MonthSummary struct {
	PeriodFrom    time.Time
	PeriodTo      time.Time
	BudgetedMinor int64
	SpentMinor    int64
	LeftMinor     int64
	Pct           int64
}

type Detail struct {
	Summary

	History []MonthSummary
}
