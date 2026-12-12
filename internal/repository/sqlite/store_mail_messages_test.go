package sqlite_test

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func seedMail(t *testing.T, store *sqlite.Store, message entity.MailMessage) entity.MailMessage {
	t.Helper()

	saved, err := store.InsertMailMessage(t.Context(), message)
	if err != nil {
		t.Fatalf("insert mail %q: %v", message.MessageRef, err)
	}

	return saved
}

func mailAt(day int) time.Time {
	return time.Date(2026, time.December, day, 9, 0, 0, 0, time.UTC)
}

func TestMailMessageRoundTrip(t *testing.T) {
	store := newStore(t)

	message := seedMail(t, store, entity.MailMessage{
		Source:          constant.MailSourceGmail,
		MessageRef:      "handle-1",
		MessageIDHeader: "<receipt@shop.example>",
		Subject:         "Your receipt",
		FromAddress:     "receipts@shop.example",
		FromName:        "Shop",
		Snippet:         "Thanks for your order",
		BodyText:        "Thanks for your order\nTotal: 25.00",
		ReceivedAt:      mailAt(1),
		ObservedAt:      mailAt(1),
		Status:          constant.MailStatusCaptured,
	})

	if message.Ref == "" || len(message.Ref) != 32 {
		t.Fatalf("ref = %q, want 32 hex", message.Ref)
	}

	loaded, found, err := store.MailMessageByRef(t.Context(), message.Ref)
	if err != nil || !found {
		t.Fatalf("by ref: found=%v err=%v", found, err)
	}

	tests := []struct {
		field string
		got   string
		want  string
	}{
		{"subject", loaded.Subject, "Your receipt"},
		{"from address", loaded.FromAddress, "receipts@shop.example"},
		{"from name", loaded.FromName, "Shop"},
		{"snippet", loaded.Snippet, "Thanks for your order"},
		{"body", loaded.BodyText, "Thanks for your order\nTotal: 25.00"},
		{"message id", loaded.MessageIDHeader, "<receipt@shop.example>"},
	}

	for _, test := range tests {
		if test.got != test.want {
			t.Errorf("%s = %q, want %q", test.field, test.got, test.want)
		}
	}

	if loaded.ContentPurgedAt != nil {
		t.Errorf("content purged at %v, want nil", loaded.ContentPurgedAt)
	}
}

func TestMailMessageSearch(t *testing.T) {
	tests := []struct {
		name   string
		filter entity.MailMessageFilter
		want   []string
	}{
		{
			name:   "subject",
			filter: entity.MailMessageFilter{Search: "receipt"},
			want:   []string{"handle-receipt"},
		},
		{
			name:   "sender address",
			filter: entity.MailMessageFilter{Search: "bank.example"},
			want:   []string{"handle-bank"},
		},
		{
			name:   "sender name only",
			filter: entity.MailMessageFilter{Search: "Coffee"},
			want:   []string{"handle-receipt"},
		},
		{
			name:   "a line inside the body",
			filter: entity.MailMessageFilter{Search: "Total"},
			want:   []string{"handle-receipt"},
		},
		{
			name:   "case folding",
			filter: entity.MailMessageFilter{Search: "RECEIPT"},
			want:   []string{"handle-receipt"},
		},
		{
			name:   "a wildcard is a literal",
			filter: entity.MailMessageFilter{Search: "%"},
			want:   []string{},
		},
		{
			name:   "no match",
			filter: entity.MailMessageFilter{Search: "nothing here"},
			want:   []string{},
		},
		{
			name:   "narrowed by sender",
			filter: entity.MailMessageFilter{From: "bank.example"},
			want:   []string{"handle-bank"},
		},
		{
			name:   "narrowed by day",
			filter: entity.MailMessageFilter{Since: mailAt(2)},
			want:   []string{"handle-receipt"},
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			store := newStore(t)
			seedMail(t, store, entity.MailMessage{
				Source:      constant.MailSourceGmail,
				MessageRef:  "handle-receipt",
				Subject:     "Your receipt",
				FromAddress: "receipts@shop.example",
				FromName:    "Coffee Shop",
				Snippet:     "Thanks for your order",
				BodyText:    "Thanks for your order\nTotal: 25.00",
				ReceivedAt:  mailAt(3),
				ObservedAt:  mailAt(3),
				Status:      constant.MailStatusCaptured,
			})
			seedMail(t, store, entity.MailMessage{
				Source:      constant.MailSourceGmail,
				MessageRef:  "handle-bank",
				Subject:     "Transaction alert",
				FromAddress: "noreply@bank.example",
				FromName:    "Bank",
				Snippet:     "A payment was made",
				BodyText:    "A payment of 10.00 was made",
				ReceivedAt:  mailAt(1),
				ObservedAt:  mailAt(1),
				Status:      constant.MailStatusSkipped,
			})

			messages, err := store.ListMailMessages(t.Context(), test.filter)
			if err != nil {
				t.Fatalf("list: %v", err)
			}

			got := make([]string, 0, len(messages))

			for _, message := range messages {
				got = append(got, message.MessageRef)
			}

			if len(got) != len(test.want) {
				t.Fatalf("refs = %v, want %v", got, test.want)
			}

			for index := range test.want {
				if got[index] != test.want[index] {
					t.Fatalf("refs = %v, want %v", got, test.want)
				}
			}
		})
	}
}

func TestKnownMailRefs(t *testing.T) {
	store := newStore(t)

	seedMail(t, store, entity.MailMessage{
		Source:     constant.MailSourceGmail,
		MessageRef: "handle-1",
		ReceivedAt: mailAt(1),
		ObservedAt: mailAt(1),
		Status:     constant.MailStatusSkipped,
	})

	known, err := store.KnownMailRefs(t.Context(), constant.MailSourceGmail,
		[]string{"handle-1", "handle-2"})
	if err != nil {
		t.Fatalf("known refs: %v", err)
	}

	if !known["handle-1"] || known["handle-2"] {
		t.Fatalf("known = %v, want only handle-1", known)
	}
}

func TestPurgeMailBodyKeepsTheRow(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()

	message := seedMail(t, store, entity.MailMessage{
		Source:      constant.MailSourceGmail,
		MessageRef:  "handle-1",
		Subject:     "Your receipt",
		FromAddress: "receipts@shop.example",
		Snippet:     "Thanks for your order",
		BodyText:    "Thanks for your order",
		ReceivedAt:  mailAt(1),
		ObservedAt:  mailAt(1),
		Status:      constant.MailStatusSkipped,
	})

	purgedAt := mailAt(2)

	purged, err := store.PurgeMailBody(ctx, message.Ref, purgedAt)
	if err != nil || !purged {
		t.Fatalf("purge: purged=%v err=%v", purged, err)
	}

	loaded, found, err := store.MailMessageByRef(ctx, message.Ref)
	if err != nil || !found {
		t.Fatalf("by ref after purge: found=%v err=%v", found, err)
	}

	if loaded.Subject != "Your receipt" || loaded.FromAddress != "receipts@shop.example" {
		t.Fatalf("the row lost its identity: %+v", loaded)
	}

	assertPurgedContent(t, loaded, purgedAt)

	again, err := store.PurgeMailBody(ctx, message.Ref, purgedAt)
	if err != nil || again {
		t.Fatalf("second purge: purged=%v err=%v, want a no-op", again, err)
	}
}

func assertPurgedContent(t *testing.T, loaded entity.MailMessage, purgedAt time.Time) {
	t.Helper()

	if loaded.BodyText != "" || loaded.Snippet != "" {
		t.Fatalf("body = %q snippet = %q, want both empty", loaded.BodyText, loaded.Snippet)
	}

	if loaded.ContentPurgedAt == nil || !loaded.ContentPurgedAt.Equal(purgedAt) {
		t.Fatalf("purged at = %v, want %v", loaded.ContentPurgedAt, purgedAt)
	}
}
