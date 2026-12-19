// Package notify holds the notification messages modules publish and the notifier
// port they write through. The notifications module implements the port; callers
// depend only on this vocabulary, never on the module.
package notify

import (
	"context"
	"strconv"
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

func FormatMoney(minor int64, code string) string {
	currency, err := entity.CurrencyByCode(code)
	if err != nil {
		return strconv.FormatInt(minor, 10) + " " + strings.ToUpper(strings.TrimSpace(code))
	}

	negative := minor < 0

	value := minor
	if negative {
		value = -value
	}

	digits := strconv.FormatInt(value, 10)

	units := int(currency.MinorUnits)
	if units > 0 && len(digits) <= units {
		digits = strings.Repeat("0", units+1-len(digits)) + digits
	}

	whole, fraction := digits, ""
	if units > 0 {
		whole, fraction = digits[:len(digits)-units], digits[len(digits)-units:]
	}

	separator := ","
	if units == 0 {
		separator = "."
	}

	whole = groupDigits(whole, separator)

	figure := whole
	if fraction != "" {
		figure += "." + fraction
	}

	prefix := currency.Symbol
	if prefix == "" {
		prefix = currency.Code + " "
	}

	if negative {
		return "-" + prefix + figure
	}

	return prefix + figure
}

func groupDigits(digits, separator string) string {
	if len(digits) <= 3 {
		return digits
	}

	var out strings.Builder

	lead := len(digits) % 3
	if lead > 0 {
		out.WriteString(digits[:lead])
	}

	for index := lead; index < len(digits); index += 3 {
		if out.Len() > 0 {
			out.WriteString(separator)
		}

		out.WriteString(digits[index : index+3])
	}

	return out.String()
}
