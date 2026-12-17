package captures

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
	"github.com/dimasbaguspm/spenicle/internal/repository"
)

type queue struct {
	captures repository.Captures
	sealer   seal.Sealer
	clock    TimeSource
	notifier notifications.Notifier
}

func NewQueue(
	captures repository.Captures,
	sealer seal.Sealer,
	clock TimeSource,
	notifier notifications.Notifier,
) Queue {
	return &queue{captures: captures, sealer: sealer, clock: clock, notifier: notifier}
}

func (q *queue) Enqueue(ctx context.Context, in EnqueueInput) (entity.Capture, bool, error) {
	return enqueue(ctx, q.captures, q.sealer, q.clock, in, q.notifier)
}

func enqueue(
	ctx context.Context,
	captures repository.Captures,
	sealer seal.Sealer,
	clock TimeSource,
	in EnqueueInput,
	notifier notifications.Notifier,
) (entity.Capture, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Captures.Enqueue")
	defer endSpan()

	key := recurringDedupeKey(in.RuleRef, in.OccurredOn)

	existing, found, err := captures.CaptureByDedupeKey(ctx, key)
	if err != nil {
		return entity.Capture{}, false, err
	}

	if found {
		opened, openErr := openCapture(ctx, sealer, existing)

		return opened, false, openErr
	}

	sealed, err := sealDraft(ctx, sealer, in)
	if err != nil {
		return entity.Capture{}, false, err
	}

	receivedAt := in.ReceivedAt
	if receivedAt.IsZero() {
		receivedAt = clock.Now()
	}

	stored, err := captures.InsertCapture(ctx, entity.Capture{
		Kind:       constant.CaptureKindRecurring,
		Status:     constant.CaptureStatusPending,
		DedupeKey:  key,
		DraftJSON:  sealed,
		ReceivedAt: receivedAt,
	})
	if err != nil {
		// two runs can race on the same due date: the unique dedupe_key decides
		raced, racedFound, lookErr := captures.CaptureByDedupeKey(ctx, key)
		if lookErr != nil || !racedFound {
			return entity.Capture{}, false, err
		}

		opened, openErr := openCapture(ctx, sealer, raced)

		return opened, false, openErr
	}

	opened, err := openCapture(ctx, sealer, stored)
	if err == nil {
		notifications.Publish(ctx, notifier,
			notifications.CaptureReady(opened.Ref, captureSummary(opened)))
	}

	return opened, true, err
}

func recurringDedupeKey(ruleRef string, due time.Time) string {
	joined := strings.Join([]string{"recurring", ruleRef, due.Format(constant.DateLayout)}, "\x00")

	sum := sha256.Sum256([]byte(joined))

	return hex.EncodeToString(sum[:])
}

func sealDraft(ctx context.Context, sealer seal.Sealer, in EnqueueInput) (string, error) {
	draft, err := json.Marshal(entity.RecurringDraft{
		RuleRef:     in.RuleRef,
		PayeeRef:    in.PayeeRef,
		AccountRef:  in.AccountRef,
		CategoryRef: in.CategoryRef,
		AmountMinor: strconv.FormatInt(in.AmountMinor, 10),
		Currency:    in.Currency,
		DueOn:       in.OccurredOn.Format(constant.DateLayout),
	})
	if err != nil {
		return "", fmt.Errorf("encode recurring draft: %w", err)
	}

	return sealTextWith(ctx, sealer, string(draft))
}

func openCapture(ctx context.Context, sealer seal.Sealer, capture entity.Capture) (entity.Capture, error) {
	var err error

	if capture.RawText, err = openTextWith(ctx, sealer, capture.RawText); err != nil {
		return entity.Capture{}, err
	}

	if capture.ResolutionNote, err = openTextWith(ctx, sealer, capture.ResolutionNote); err != nil {
		return entity.Capture{}, err
	}

	if capture.DraftJSON, err = openTextWith(ctx, sealer, capture.DraftJSON); err != nil {
		return entity.Capture{}, err
	}

	return capture, nil
}

func sealTextWith(ctx context.Context, sealer seal.Sealer, plain string) (string, error) {
	if strings.TrimSpace(plain) == "" {
		return "", nil
	}

	sealed, err := sealer.Seal(ctx, []byte(plain))
	if err != nil {
		return "", fmt.Errorf("seal capture text: %w", err)
	}

	return sealed, nil
}

func openTextWith(ctx context.Context, sealer seal.Sealer, sealed string) (string, error) {
	if strings.TrimSpace(sealed) == "" {
		return "", nil
	}

	plain, err := sealer.Open(ctx, sealed)
	if err != nil {
		// a capture written before APP_SECRET existed stays readable as a row
		if errors.Is(err, seal.ErrNoSecret) {
			return "", nil
		}

		return "", fmt.Errorf("open capture text: %w", err)
	}

	return string(plain), nil
}
