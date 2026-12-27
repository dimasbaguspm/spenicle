package handlers

import (
	"strings"
	"testing"
)

func TestCreditMetadataRoundTrip(t *testing.T) {
	tests := []struct {
		name        string
		existing    string
		request     creditRequest
		wantUsed    string
		wantAppear  bool
		wantCleared bool
	}{
		{
			name:       "stores the three card states and derives used from limit",
			existing:   `{"appearance":{"icon":"card"}}`,
			request:    creditRequest{LimitMinor: "10000000", AvailableMinor: "6917960", OnHoldMinor: "100000"},
			wantUsed:   "2982040",
			wantAppear: true,
		},
		{
			name:        "an empty object clears the card block",
			existing:    `{"credit":{"limit_minor":"100"}}`,
			request:     creditRequest{},
			wantCleared: true,
		},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			assertCreditCase(t, testCase.existing, testCase.request,
				testCase.wantUsed, testCase.wantAppear, testCase.wantCleared)
		})
	}
}

func assertCreditCase(
	t *testing.T,
	existing string,
	request creditRequest,
	wantUsed string,
	wantAppear, wantCleared bool,
) {
	t.Helper()

	metadata, err := mergeCredit(existing, request)
	if err != nil {
		t.Fatalf("merge: %v", err)
	}

	card := creditValue(metadata)
	if wantCleared {
		if card != nil {
			t.Fatalf("card = %+v, want nil", card)
		}

		return
	}

	if card == nil {
		t.Fatalf("card = nil")
	}

	if card.UsedMinor != wantUsed {
		t.Fatalf("used_minor = %q, want %q", card.UsedMinor, wantUsed)
	}

	if wantAppear && !strings.Contains(metadata, `"appearance"`) {
		t.Fatalf("metadata = %s, lost appearance", metadata)
	}
}
