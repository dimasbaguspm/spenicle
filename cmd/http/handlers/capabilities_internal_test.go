package handlers

import (
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestCapabilitiesAreIndependent(t *testing.T) {
	cases := []struct {
		name       string
		extraction bool
	}{
		{name: "no rail is configured"},
		{name: "the SnapToJSON rail is wired", extraction: true},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			appSettings := entity.Settings{BaseCurrency: "IDR", Timezone: "UTC"}

			payload := toSettingsResponse(appSettings, "Ucup", testCase.extraction)
			if payload.ExtractionEnabled != testCase.extraction {
				t.Fatalf("extraction_enabled = %v, want %v", payload.ExtractionEnabled, testCase.extraction)
			}

			if payload.AIAssistance {
				t.Fatal("ai_assistance is reserved and must always read false")
			}

			if payload.Timezone != "UTC" {
				t.Fatalf("timezone = %q, want the stored value", payload.Timezone)
			}
		})
	}
}
