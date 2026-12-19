package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func (s *Store) SaveRates(ctx context.Context, rates []entity.Rate) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.SaveRates")
	defer endSpan()

	if len(rates) == 0 {
		return nil
	}

	return s.WithTx(ctx, func(ctx context.Context, tx *sql.Tx) error {
		for _, rate := range rates {
			ref := rate.Ref
			if ref == "" {
				ref = uuid.New()
			}

			if _, err := tx.ExecContext(ctx, `
				INSERT INTO fx_rates (ref, base, quote, on_date, rate, source, fetched_at)
				VALUES (?, ?, ?, ?, ?, ?, ?)
				ON CONFLICT (base, quote, on_date) DO UPDATE SET
					rate = excluded.rate,
					source = excluded.source,
					fetched_at = excluded.fetched_at`,
				ref,
				rate.Base,
				rate.Quote,
				rate.OnDate.Format(constant.DateLayout),
				rate.Rate,
				rate.Source,
				rate.FetchedAt.Format(constant.TimestampLayout),
			); err != nil {
				return fmt.Errorf("save rate %s/%s: %w", rate.Base, rate.Quote, err)
			}
		}

		return nil
	})
}

func (s *Store) RateOn(
	ctx context.Context,
	base, quote string,
	on time.Time,
) (entity.Rate, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.RateOn")
	defer endSpan()

	return s.rateWhere(ctx, base, quote, `AND on_date = ?`, on.Format(constant.DateLayout))
}

func (s *Store) RateOnOrBefore(
	ctx context.Context,
	base, quote string,
	on time.Time,
) (entity.Rate, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.RateOnOrBefore")
	defer endSpan()

	return s.rateWhere(ctx, base, quote,
		`AND on_date <= ? ORDER BY on_date DESC LIMIT 1`, on.Format(constant.DateLayout))
}

func (s *Store) rateWhere(
	ctx context.Context,
	base, quote, condition string,
	arg any,
) (entity.Rate, bool, error) {
	var (
		rate      entity.Rate
		onDate    string
		fetchedAt string
	)

	//nolint:gosec // G202: condition is one of two literals, never caller text
	query := `
		SELECT ref, base, quote, on_date, rate, source, fetched_at
		FROM fx_rates
		WHERE base = ? AND quote = ? ` + condition

	err := s.db.QueryRowContext(ctx, query, base, quote, arg).
		Scan(&rate.Ref, &rate.Base, &rate.Quote, &onDate, &rate.Rate, &rate.Source, &fetchedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.Rate{}, false, nil
	}

	if err != nil {
		return entity.Rate{}, false, fmt.Errorf("read rate %s/%s: %w", base, quote, err)
	}

	parsedOn, err := time.Parse(constant.DateLayout, onDate)
	if err != nil {
		return entity.Rate{}, false, fmt.Errorf("rate date %q: %w", onDate, err)
	}

	parsedAt, err := time.Parse(constant.TimestampLayout, fetchedAt)
	if err != nil {
		return entity.Rate{}, false, fmt.Errorf("rate timestamp %q: %w", fetchedAt, err)
	}

	rate.OnDate = parsedOn
	rate.FetchedAt = parsedAt

	return rate, true, nil
}

func (s *Store) ListRates(ctx context.Context) ([]entity.Rate, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListRates")
	defer endSpan()

	return s.scanRates(ctx, `
		SELECT ref, base, quote, on_date, rate, source, fetched_at
		FROM fx_rates ORDER BY on_date, base, quote`)
}

func (s *Store) SheetOn(ctx context.Context, on time.Time) ([]entity.Rate, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.SheetOn")
	defer endSpan()

	return s.scanRates(ctx, `
		SELECT ref, base, quote, on_date, rate, source, fetched_at
		FROM fx_rates
		WHERE on_date = (SELECT MAX(on_date) FROM fx_rates WHERE on_date <= ?)
		ORDER BY base, quote`, on.Format(constant.DateLayout))
}

func (s *Store) RateDays(ctx context.Context, limit int) ([]time.Time, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.RateDays")
	defer endSpan()

	return scanRows(ctx, s.db, "rate days", `
		SELECT DISTINCT on_date FROM fx_rates ORDER BY on_date DESC LIMIT ?`,
		[]any{limit},
		func(row rowScanner) (time.Time, error) {
			var day string
			if scanErr := row.Scan(&day); scanErr != nil {
				return time.Time{}, fmt.Errorf("scan rate day: %w", scanErr)
			}

			parsed, parseErr := time.Parse(constant.DateLayout, day)
			if parseErr != nil {
				return time.Time{}, fmt.Errorf("rate day %q: %w", day, parseErr)
			}

			return parsed, nil
		})
}

func (s *Store) scanRates(ctx context.Context, query string, args ...any) ([]entity.Rate, error) {
	return scanRows(ctx, s.db, "rates", query, args, func(row rowScanner) (entity.Rate, error) {
		var (
			rate      entity.Rate
			onDate    string
			fetchedAt string
		)

		if scanErr := row.Scan(&rate.Ref, &rate.Base, &rate.Quote, &onDate,
			&rate.Rate, &rate.Source, &fetchedAt); scanErr != nil {
			return entity.Rate{}, fmt.Errorf("scan rate: %w", scanErr)
		}

		var err error
		if rate.OnDate, err = time.Parse(constant.DateLayout, onDate); err != nil {
			return entity.Rate{}, fmt.Errorf("rate date %q: %w", onDate, err)
		}

		if rate.FetchedAt, err = time.Parse(constant.TimestampLayout, fetchedAt); err != nil {
			return entity.Rate{}, fmt.Errorf("rate timestamp %q: %w", fetchedAt, err)
		}

		return rate, nil
	})
}
