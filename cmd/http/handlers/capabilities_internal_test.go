package handlers

import (
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestCapabilitiesAreIndependent(t *testing.T) {
	cases := []struct {
		name       string
		extraction bool
		assistant  bool
	}{
		{name: "no rail is configured"},
		{name: "the SnapToJSON rail is wired", extraction: true},
		{name: "the assistant has a provider", assistant: true},
		{name: "both capabilities are separate", extraction: true, assistant: true},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			appSettings := entity.Settings{BaseCurrency: "IDR", Timezone: "UTC"}

			payload := toSettingsResponse(appSettings, "Ucup", settingsCapabilities{
				extraction: testCase.extraction,
				assistant:  testCase.assistant,
			})
			if payload.ExtractionEnabled != testCase.extraction {
				t.Fatalf("extraction_enabled = %v, want %v", payload.ExtractionEnabled, testCase.extraction)
			}

			if payload.AIAssistance != testCase.assistant {
				t.Fatalf("ai_assistance = %v, want %v", payload.AIAssistance, testCase.assistant)
			}

			if payload.Timezone != "UTC" {
				t.Fatalf("timezone = %q, want the stored value", payload.Timezone)
			}
		})
	}
}
