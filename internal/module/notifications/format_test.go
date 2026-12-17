package notifications_test

import (
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
)

func TestFormatMoney(t *testing.T) {
	cases := []struct {
		name   string
		minor  int64
		code   string
		wanted string
	}{
		{name: "IDR has no fraction and dots the thousands", minor: 25000, code: "IDR", wanted: "Rp25.000"},
		{name: "USD has two fractions and commas the thousands", minor: 123456, code: "USD", wanted: "$1,234.56"},
		{name: "negative keeps the sign", minor: -500, code: "USD", wanted: "-$5.00"},
		{name: "zero minor units stays plain", minor: 0, code: "IDR", wanted: "Rp0"},
		{name: "unknown code falls back to code and raw units", minor: 100, code: "XYZ", wanted: "100 XYZ"},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			if got := notifications.FormatMoney(testCase.minor, testCase.code); got != testCase.wanted {
				t.Fatalf("format = %q, want %q", got, testCase.wanted)
			}
		})
	}
}

func TestEventsCarryActions(t *testing.T) {
	cases := []struct {
		name        string
		event       notifications.Event
		wantKind    string
		wantActions int
		wantURL     string
	}{
		{
			name:        "capture ready has review and draft",
			event:       notifications.CaptureReady("abc", "coffee"),
			wantKind:    "capture_ready",
			wantActions: 2,
			wantURL:     "/manage/captures/abc",
		},
		{
			name:        "entry posted has view and edit",
			event:       notifications.EntryPosted("def", "Rp1.000 · Kopi"),
			wantKind:    "entry_posted",
			wantActions: 2,
			wantURL:     "/ledger/def",
		},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			if testCase.event.Kind != testCase.wantKind {
				t.Fatalf("kind = %q, want %q", testCase.event.Kind, testCase.wantKind)
			}

			if len(testCase.event.Message.Actions) != testCase.wantActions {
				t.Fatalf("actions = %d, want %d", len(testCase.event.Message.Actions), testCase.wantActions)
			}

			if testCase.event.Message.URL != testCase.wantURL {
				t.Fatalf("url = %q, want %q", testCase.event.Message.URL, testCase.wantURL)
			}
		})
	}
}
