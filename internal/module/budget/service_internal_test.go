package budget

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestPercent(t *testing.T) {
	tests := []struct {
		name     string
		spent    int64
		budgeted int64
		want     int64
	}{
		{name: "exact share", spent: 1_200_000, budgeted: 1_500_000, want: 80},
		{name: "zero spent", spent: 0, budgeted: 1_500_000, want: 0},
		{name: "whole budget", spent: 1_500_000, budgeted: 1_500_000, want: 100},
		{name: "over budget", spent: 1_800_000, budgeted: 1_500_000, want: 120},
		{name: "rounds half away from zero", spent: 5, budgeted: 8, want: 63},
		{name: "refund is negative", spent: -100, budgeted: 1_000, want: -10},
		{name: "zero budget is safe", spent: 100, budgeted: 0, want: 0},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			if got := Percent(testCase.spent, testCase.budgeted); got != testCase.want {
				t.Fatalf("Percent(%d, %d) = %d, want %d",
					testCase.spent, testCase.budgeted, got, testCase.want)
			}
		})
	}
}

func TestVersionInForcePicksTheLatestStartOnOrBeforeTheWindowEnd(t *testing.T) {
	day := func(value string) time.Time {
		parsed, err := time.Parse("2006-01-02", value)
		if err != nil {
			t.Fatalf("parse %q: %v", value, err)
		}

		return parsed
	}

	versions := []entity.Budget{
		{Ref: "old", AmountMinor: 1_500_000, StartsOn: day("2026-01-01")},
		{Ref: "new", AmountMinor: 2_000_000, StartsOn: day("2026-02-01")},
		{Ref: "later", AmountMinor: 2_500_000, StartsOn: day("2026-04-01")},
	}

	tests := []struct {
		name  string
		to    string
		want  string
		found bool
	}{
		{name: "before the first start is not found", to: "2025-12-31", found: false},
		{name: "first month", to: "2026-01-31", want: "old", found: true},
		{name: "new version month", to: "2026-02-28", want: "new", found: true},
		{name: "month before a later version keeps the previous", to: "2026-03-31", want: "new", found: true},
		{name: "later version month", to: "2026-04-30", want: "later", found: true},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			got, found := versionInForce(versions, day(testCase.to))
			if found != testCase.found {
				t.Fatalf("found = %v, want %v", found, testCase.found)
			}

			if found && got.Ref != testCase.want {
				t.Fatalf("ref = %q, want %q", got.Ref, testCase.want)
			}
		})
	}
}

func TestMonthWindowIsCalendarDatesInUTC(t *testing.T) {
	month := time.Date(2026, time.February, 15, 12, 0, 0, 0, time.FixedZone("WIB", 7*3600))

	from, to := monthWindow(month)

	if from.Format("2006-01-02") != "2026-02-01" || to.Format("2006-01-02") != "2026-02-28" {
		t.Fatalf("window = %s..%s, want 2026-02-01..2026-02-28", from, to)
	}

	if from.Location() != time.UTC || to.Location() != time.UTC {
		t.Fatalf("window location = %s/%s, want UTC", from.Location(), to.Location())
	}
}
