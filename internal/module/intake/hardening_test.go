package intake_test

import (
	"testing"
	"time"
)

func TestRefreshDoesNotRestoreAPurgedMailBody(t *testing.T) {
	mailbox := newMailbox(sampleMail())
	store := newStore()
	service, _ := newService(t, mailbox, store, &fakeCaptures{})
	configure(t, service, true, bankWatch())

	now := time.Unix(1_700_000_100, 0).UTC()
	if _, err := service.Poll(t.Context(), now); err != nil {
		t.Fatal(err)
	}

	known := store.bySource["gmail-1"]
	purgedAt := now.Add(time.Hour)
	known.BodyText = ""
	known.Snippet = ""
	known.ContentPurgedAt = &purgedAt
	store.bySource["gmail-1"] = known

	refreshed, err := service.Refresh(t.Context(), known.Ref, now.Add(2*time.Hour))
	if err != nil {
		t.Fatal(err)
	}

	if refreshed.BodyText != "" || refreshed.Snippet != "" {
		t.Fatalf("refresh restored purged mail content: body=%q snippet=%q",
			refreshed.BodyText, refreshed.Snippet)
	}

	stored := store.bySource["gmail-1"]
	if stored.BodyText != "" || stored.Snippet != "" {
		t.Fatalf("stored mail content came back after purge: body=%q snippet=%q",
			stored.BodyText, stored.Snippet)
	}
	if stored.ContentPurgedAt == nil {
		t.Fatal("refresh dropped content_purged_at")
	}
}
