package notifications

import (
	"context"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type Event struct {
	Kind      string
	DedupeKey string
	Message   entity.NotificationMessage
}

type Notifier interface {
	Notify(ctx context.Context, kind, dedupeKey string, message entity.NotificationMessage) (int, error)
}

func CaptureReady(ref string) Event {
	return Event{
		Kind:      constant.NotificationKindCaptureReady,
		DedupeKey: constant.NotificationKindCaptureReady + ":" + ref,
		Message: entity.NotificationMessage{
			Title: "Capture ready",
			Body:  "A new capture is ready to review.",
			URL:   "/manage/captures/" + ref,
			Tag:   "capture-" + ref,
		},
	}
}

func EntryPosted(ref string) Event {
	return Event{
		Kind:      constant.NotificationKindEntryPosted,
		DedupeKey: constant.NotificationKindEntryPosted + ":" + ref,
		Message: entity.NotificationMessage{
			Title: "Entry posted",
			Body:  "A new entry was added to your ledger.",
			URL:   "/ledger/" + ref,
			Tag:   "entry-" + ref,
		},
	}
}

func Publish(ctx context.Context, notifier Notifier, event Event) {
	if notifier == nil {
		return
	}

	_, _ = notifier.Notify(ctx, event.Kind, event.DedupeKey, event.Message)
}
