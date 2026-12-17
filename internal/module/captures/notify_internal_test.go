package captures

import (
	"strings"
	"testing"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func TestCaptureSummary(t *testing.T) {
	long := strings.Repeat("a", 100)

	cases := []struct {
		name    string
		capture entity.Capture
		want    string
	}{
		{
			name: "an OCR draft carries amount, merchant and payment method",
			capture: entity.Capture{
				Kind:      constant.CaptureKindImage,
				DraftJSON: `{"data":{"merchant":"KOPI KENANGAN","total":"25000","currency":"IDR","payment_method":"Cash"},"valid":true}`,
			},
			want: "Rp25.000 · KOPI KENANGAN\nCash",
		},
		{
			name: "a manual capture shows its words",
			capture: entity.Capture{
				Kind:    constant.CaptureKindManual,
				RawText: "  coffee   with   friends  ",
			},
			want: "coffee with friends",
		},
		{
			name: "a recurring draft shows amount and due date",
			capture: entity.Capture{
				Kind:      constant.CaptureKindRecurring,
				DraftJSON: `{"recurring_rule_ref":"rule","amount_minor":"150000","currency":"IDR","due_on":"2026-12-17"}`,
			},
			want: "Rp150.000 · Recurring\nDue 2026-12-17",
		},
		{
			name:    "a capture with nothing to read falls back to its kind",
			capture: entity.Capture{Kind: constant.CaptureKindImage},
			want:    "Photo capture ready",
		},
		{
			name:    "a long raw text is clipped",
			capture: entity.Capture{Kind: constant.CaptureKindManual, RawText: long},
			want:    strings.Repeat("a", 79) + "…",
		},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			if got := captureSummary(testCase.capture); got != testCase.want {
				t.Fatalf("summary = %q, want %q", got, testCase.want)
			}
		})
	}
}
