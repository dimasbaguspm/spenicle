package handlers

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/actor"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
)

const (
	catchUpCap     = 60
	dueLimit       = 100
	daysPerWeek    = 7
	minutesPerHour = 60
	minutesPerDay  = 24 * minutesPerHour
)

func (r *Runner) Run(ctx context.Context) (Summary, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Recurring.Run")
	defer endSpan()

	ctx = actor.With(ctx, actor.From{Kind: constant.AuditActorWorker})

	now := r.clock.Now()

	due, err := r.rules.DueRecurring(ctx, localTime(now, 0, 0, r.zone()), dueLimit)
	if err != nil {
		return Summary{}, fmt.Errorf("due recurring rules: %w", err)
	}

	var (
		summary  Summary
		firstErr error
	)

	for _, rule := range due {
		ruleErr := r.runRule(ctx, rule, now, &summary)
		if ruleErr != nil && firstErr == nil {
			firstErr = fmt.Errorf("recurring rule %s: %w", rule.Ref, ruleErr)
		}
	}

	r.collect(ctx, now)
	r.collectImports(ctx, now)
	r.collectUploads(ctx, now)
	r.runExports(ctx, now)
	r.sweepMail(ctx, now)
	r.pruneNotifications(ctx, now)
	r.ensureRates(ctx, now)
	r.optimizeStats(ctx)
	r.checkIntegrity(ctx)
	r.record(ctx, r.clock.Now())

	return summary, firstErr
}

func (r *Runner) Serve(ctx context.Context, every time.Duration) {
	r.tick(ctx)
	r.submitTick(ctx)
	r.pollTick(ctx)
	r.notificationTick(ctx)
	r.runIntake(ctx, r.clock.Now())

	full := time.NewTicker(every)
	defer full.Stop()

	queue := time.NewTicker(ExtractionEvery)
	defer queue.Stop()

	poll := time.NewTicker(PollEvery)
	defer poll.Stop()

	mail := time.NewTicker(IntakeEvery)
	defer mail.Stop()

	notify := time.NewTicker(NotificationEvery)
	defer notify.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-full.C:
			r.tick(ctx)
		case <-queue.C:
			r.submitTick(ctx)
		case <-poll.C:
			r.pollTick(ctx)
		case <-mail.C:
			r.runIntake(ctx, r.clock.Now())
		case <-notify.C:
			r.notificationTick(ctx)
		}
	}
}

func (r *Runner) runRule(
	ctx context.Context,
	rule entity.Recurring,
	now time.Time,
	summary *Summary,
) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Recurring.RunRule")
	defer endSpan()

	telemetry.Ref(ctx, rule.Ref)

	due := localTime(rule.NextDueOn, 0, 0, r.zone())
	today := localTime(now, 0, 0, r.zone())

	done := rule.OccurrencesDone

	for count := 0; count < catchUpCap && !due.After(today) && !pastEnd(rule, due); count++ {
		if !moreToCome(rule, done) {
			break
		}

		created, err := r.enqueue(ctx, rule, due, rule.OccurrenceAmount(done+1))
		if err != nil {
			summary.Failed++

			return err
		}

		done++

		if created {
			summary.Queued++
		} else {
			summary.Skipped++
		}

		next := nextOccurrence(due, rule)

		advanced, err := r.store.AdvanceRecurring(ctx, rule.Ref, due, next, now)
		if err != nil {
			summary.Failed++

			return fmt.Errorf("advance recurring rule %s: %w", rule.Ref, err)
		}

		if !advanced {
			summary.Skipped++

			return nil
		}

		due = next
	}

	return r.finish(ctx, rule, done, summary)
}

// moreToCome answers whether the plan still owes an occurrence: a rule without a count always does.
func moreToCome(rule entity.Recurring, done int) bool {
	return rule.Occurrences <= 0 || done < rule.Occurrences
}

// finish ends a plan once every occurrence it was given has been queued, so it cannot outlive its
// count. A rule without a count is left alone.
func (r *Runner) finish(
	ctx context.Context,
	rule entity.Recurring,
	done int,
	summary *Summary,
) error {
	if moreToCome(rule, done) {
		return nil
	}

	if err := r.store.EndRecurring(ctx, rule.Ref); err != nil {
		summary.Failed++

		return fmt.Errorf("end recurring rule %s: %w", rule.Ref, err)
	}

	return nil
}

func (r *Runner) enqueue(
	ctx context.Context,
	rule entity.Recurring,
	due time.Time,
	amount int64,
) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Recurring.Enqueue")
	defer endSpan()

	draft, err := r.draft(ctx, rule, due, amount)
	if err != nil {
		return false, err
	}

	_, created, err := r.queue.Enqueue(ctx, draft)
	if err != nil {
		return false, err
	}

	return created, nil
}

func (r *Runner) draft(
	ctx context.Context,
	rule entity.Recurring,
	due time.Time,
	amount int64,
) (captures.EnqueueInput, error) {
	categoryRef, err := r.categoryRef(ctx, rule.CategoryRef)
	if err != nil {
		return captures.EnqueueInput{}, err
	}

	return captures.EnqueueInput{
		RuleRef:     rule.Ref,
		OccurredOn:  due,
		PayeeRef:    rule.PayeeRef,
		AccountRef:  rule.AccountRef,
		CategoryRef: categoryRef,
		AmountMinor: amount,
		Currency:    rule.Currency,
	}, nil
}

func (r *Runner) categoryRef(ctx context.Context, ref string) (string, error) {
	if ref != "" {
		return ref, nil
	}

	account, found, err := r.store.FindAccount(
		ctx, constant.SeedExpenseAccount, constant.AccountKindExpense,
	)
	if err != nil {
		return "", fmt.Errorf("find account %s: %w", constant.SeedExpenseAccount, err)
	}

	if !found {
		return "", fmt.Errorf("%w: account %s", entity.ErrNotFound, constant.SeedExpenseAccount)
	}

	return account.Ref, nil
}

func (r *Runner) tick(ctx context.Context) {
	start := time.Now()

	summary, err := r.Run(ctx)

	outcome := telemetry.OutcomeOK
	if err != nil {
		outcome = telemetry.OutcomeFailed
	}

	telemetry.RecordWorkerRun(ctx, telemetry.JobRecurring, outcome, int64(summary.Queued), time.Since(start))

	if err != nil {
		r.logger.Error(ctx, "recurring run failed", slog.Any("error", err))

		return
	}

	r.logger.Info(ctx, "recurring run finished",
		slog.Int("queued", summary.Queued),
		slog.Int("skipped", summary.Skipped))
}

// localTime is the wall clock of day in loc, clamped forward when the offset
// skips it: 02:30 on a spring-forward morning becomes the 03:00 that exists.
func localTime(day time.Time, hour, minute int, loc *time.Location) time.Time {
	year, month, date := day.Date()
	want := time.Date(year, month, date, hour, minute, 0, 0, loc)

	if want.Hour() == hour && want.Minute() == minute {
		return want
	}

	target := hour*minutesPerHour + minute
	midnight := time.Date(year, month, date, 0, 0, 0, 0, loc)

	for elapsed := 0; elapsed <= minutesPerDay; elapsed++ {
		candidate := midnight.Add(time.Duration(elapsed) * time.Minute)
		local := candidate.In(loc)

		if local.Day() == date && local.Hour()*minutesPerHour+local.Minute() >= target {
			return candidate
		}
	}

	return want
}

func pastEnd(rule entity.Recurring, due time.Time) bool {
	return rule.EndsOn != nil && due.After(*rule.EndsOn)
}

func nextOccurrence(due time.Time, rule entity.Recurring) time.Time {
	return shiftToBusinessDay(advance(due, rule), rule.BusinessDayShift)
}

func advance(due time.Time, rule entity.Recurring) time.Time {
	step := rule.IntervalN
	if step < 1 {
		step = 1
	}

	switch rule.Cadence {
	case constant.RecurringCadenceDaily:
		return due.AddDate(0, 0, step)
	case constant.RecurringCadenceWeekly:
		return due.AddDate(0, 0, daysPerWeek*step)
	case constant.RecurringCadenceYearly:
		return due.AddDate(step, 0, 0)
	default:
		return advanceMonthly(due, rule.DayOfMonth, step)
	}
}

func advanceMonthly(due time.Time, dayOfMonth, step int) time.Time {
	day := dayOfMonth
	if day == 0 {
		day = due.Day()
	}

	first := time.Date(due.Year(), due.Month(), 1, 0, 0, 0, 0, due.Location()).AddDate(0, step, 0)
	if last := daysIn(first); day > last {
		day = last
	}

	return time.Date(first.Year(), first.Month(), day, 0, 0, 0, 0, due.Location())
}

func daysIn(month time.Time) int {
	return time.Date(month.Year(), month.Month()+1, 0, 0, 0, 0, 0, month.Location()).Day()
}

func shiftToBusinessDay(day time.Time, shift string) time.Time {
	switch shift {
	case constant.ShiftNext:
		for weekend(day) {
			day = day.AddDate(0, 0, 1)
		}
	case constant.ShiftPrev:
		for weekend(day) {
			day = day.AddDate(0, 0, -1)
		}
	}

	return day
}

func weekend(day time.Time) bool {
	return day.Weekday() == time.Saturday || day.Weekday() == time.Sunday
}

func (r *Runner) checkIntegrity(ctx context.Context) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Worker.Handler.Integrity")
	defer endSpan()

	if err := r.store.IntegrityCheck(ctx); err != nil {
		r.logger.Warn(ctx, "database integrity check failed", slog.Any("error", err))
	}
}
