package notifications

import (
	"context"
	"strings"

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

func CaptureReady(ref, body string) Event {
	if strings.TrimSpace(body) == "" {
		body = "A new item is ready for your review."
	}

	return Event{
		Kind:      constant.NotificationKindCaptureReady,
		DedupeKey: constant.NotificationKindCaptureReady + ":" + ref,
		Message: entity.NotificationMessage{
			Kind:  constant.NotificationKindCaptureReady,
			Title: "Ready for review",
			Body:  body,
			URL:   "/manage/captures/" + ref,
			Tag:   "capture-" + ref,
			Actions: []entity.NotificationAction{
				{Action: "review", Title: "Review", URL: "/manage/captures/" + ref},
				{Action: "draft", Title: "Draft", URL: "/manage/captures/" + ref + "/draft"},
			},
		},
	}
}

func EntryPosted(ref, body string) Event {
	if strings.TrimSpace(body) == "" {
		body = "A new entry was added to your records."
	}

	return Event{
		Kind:      constant.NotificationKindEntryPosted,
		DedupeKey: constant.NotificationKindEntryPosted + ":" + ref,
		Message: entity.NotificationMessage{
			Kind:  constant.NotificationKindEntryPosted,
			Title: "Entry saved",
			Body:  body,
			URL:   "/ledger/" + ref,
			Tag:   "entry-" + ref,
			Actions: []entity.NotificationAction{
				{Action: "view", Title: "View", URL: "/ledger/" + ref},
				{Action: "edit", Title: "Edit", URL: "/ledger/" + ref + "/edit"},
			},
		},
	}
}

func Publish(ctx context.Context, notifier Notifier, event Event) {
	if notifier == nil {
		return
	}

	_, _ = notifier.Notify(ctx, event.Kind, event.DedupeKey, event.Message)
}
