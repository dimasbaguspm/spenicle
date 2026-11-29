package ledger

import (
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestSamePostingsDecidesEditOrCorrection(t *testing.T) {
	original := []entity.Posting{
		{AccountRef: "cash", AmountMinor: -1500, FXRate: "0.00006"},
		{AccountRef: "food", AmountMinor: 1500, FXRate: "0.00006"},
	}

	built := func(cash, food int64, rate string) []entity.Posting {
		return []entity.Posting{
			{AccountRef: "cash", AmountMinor: cash, FXRate: rate},
			{AccountRef: "food", AmountMinor: food, FXRate: rate},
		}
	}

	tests := []struct {
		name string
		sent []PostingInput
		next []entity.Posting
		want bool
	}{
		{
			name: "no postings sent keeps the entry's own money",
			sent: nil,
			next: built(-1500, 1500, "0.00006"),
			want: true,
		},
		{
			name: "the same accounts and amounts, no rate typed",
			sent: []PostingInput{
				{AccountRef: "cash", AmountMinor: -1500},
				{AccountRef: "food", AmountMinor: 1500},
			},
			next: built(-1500, 1500, "0.00007"),
			want: true,
		},
		{
			name: "the same amounts, a rate the entry does not carry",
			sent: []PostingInput{
				{AccountRef: "cash", AmountMinor: -1500, FXRate: "0.00009"},
				{AccountRef: "food", AmountMinor: 1500, FXRate: "0.00009"},
			},
			next: built(-1500, 1500, "0.00009"),
			want: false,
		},
		{
			name: "another amount",
			sent: []PostingInput{
				{AccountRef: "cash", AmountMinor: -1600},
				{AccountRef: "food", AmountMinor: 1600},
			},
			next: built(-1600, 1600, "0.00006"),
			want: false,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if got := samePostings(original, test.sent, test.next); got != test.want {
				t.Fatalf("samePostings = %v, want %v", got, test.want)
			}
		})
	}
}
