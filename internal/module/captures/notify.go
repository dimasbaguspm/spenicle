package captures

import (
	"encoding/json"
	"strconv"
	"strings"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
)

const (
	snippetRunes   = 80
	merchantRunes  = 60
	fieldTextRunes = 40
)

func captureSummary(capture entity.Capture) string {
	if summary := draftSummary(capture.DraftJSON); summary != "" {
		return summary
	}

	if text := snippet(capture.RawText); text != "" {
		return text
	}

	return kindLabel(capture.Kind) + " capture ready"
}

func draftSummary(raw string) string {
	if strings.TrimSpace(raw) == "" {
		return ""
	}

	if summary := receiptDraftSummary(raw); summary != "" {
		return summary
	}

	var recurring entity.RecurringDraft
	if err := json.Unmarshal([]byte(raw), &recurring); err != nil {
		return ""
	}

	if recurring.AmountMinor == "" && recurring.DueOn == "" {
		return ""
	}

	line1 := []string{}
	if amount, ok := formatMinor(recurring.AmountMinor, recurring.Currency); ok {
		line1 = append(line1, amount)
	}

	line1 = append(line1, "Recurring")

	line2 := ""
	if recurring.DueOn != "" {
		line2 = "Due " + recurring.DueOn
	}

	return joinLines(strings.Join(line1, " · "), line2)
}

func receiptDraftSummary(raw string) string {
	var envelope struct {
		Data json.RawMessage `json:"data"`
	}
	if json.Unmarshal([]byte(raw), &envelope) != nil || len(envelope.Data) == 0 {
		return ""
	}

	var fields struct {
		Merchant      string `json:"merchant"`
		Total         string `json:"total"`
		Currency      string `json:"currency"`
		PaymentMethod string `json:"payment_method"`
	}
	if json.Unmarshal(envelope.Data, &fields) != nil {
		return ""
	}

	parts := make([]string, 0, 2)
	if amount, ok := formatMinor(fields.Total, fields.Currency); ok {
		parts = append(parts, amount)
	}

	if merchant := shorten(fields.Merchant, merchantRunes); merchant != "" {
		parts = append(parts, merchant)
	}

	if len(parts) == 0 {
		return ""
	}

	line2 := ""
	if method := shorten(fields.PaymentMethod, fieldTextRunes); method != "" {
		line2 = method
	}

	return joinLines(strings.Join(parts, " · "), line2)
}

func formatMinor(raw, code string) (string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", false
	}

	minor, err := strconv.ParseInt(trimmed, 10, 64)
	if err != nil {
		return "", false
	}

	return notifications.FormatMoney(minor, code), true
}

func joinLines(first, second string) string {
	if second == "" {
		return first
	}

	return first + "\n" + second
}

func snippet(raw string) string {
	return shorten(strings.Join(strings.Fields(raw), " "), snippetRunes)
}

func shorten(raw string, limit int) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}

	runes := []rune(trimmed)
	if len(runes) <= limit {
		return trimmed
	}

	return string(runes[:limit-1]) + "…"
}

func kindLabel(kind string) string {
	switch kind {
	case constant.CaptureKindShare:
		return "Shared"
	case constant.CaptureKindImage:
		return "Photo"
	case constant.CaptureKindEmail:
		return "Email"
	case constant.CaptureKindStatement:
		return "Statement"
	case constant.CaptureKindRecurring:
		return "Recurring"
	default:
		return "Manual"
	}
}
