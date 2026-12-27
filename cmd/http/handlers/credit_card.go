package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
)

const creditCardMetadataKey = "credit_card"

type creditCardRequest struct {
	LimitMinor            string `json:"limit_minor,omitempty"             pattern:"^[0-9]+$"            validate:"omitempty,money"`
	AvailableMinor        string `json:"available_minor,omitempty"         pattern:"^[0-9]+$"            validate:"omitempty,money"`
	OnHoldMinor           string `json:"on_hold_minor,omitempty"           pattern:"^[0-9]+$"            validate:"omitempty,money"`
	UsedMinor             string `json:"used_minor,omitempty"              pattern:"^[0-9]+$"            validate:"omitempty,money"`
	StatementBalanceMinor string `json:"statement_balance_minor,omitempty" pattern:"^[0-9]+$"            validate:"omitempty,money"`
	StatementOn           string `format:"date"                            json:"statement_on,omitempty" validate:"omitempty,datestr"`
	DueOn                 string `format:"date"                            json:"due_on,omitempty"       validate:"omitempty,datestr"`
}

type creditCardStored struct {
	LimitMinor            string `json:"limit_minor,omitempty"`
	AvailableMinor        string `json:"available_minor,omitempty"`
	OnHoldMinor           string `json:"on_hold_minor,omitempty"`
	UsedMinor             string `json:"used_minor,omitempty"`
	StatementBalanceMinor string `json:"statement_balance_minor,omitempty"`
	StatementOn           string `json:"statement_on,omitempty"`
	DueOn                 string `json:"due_on,omitempty"`
}

type creditCardResponse struct {
	LimitMinor            string `json:"limit_minor,omitempty"             pattern:"^[+-]?[0-9]+$"`
	AvailableMinor        string `json:"available_minor,omitempty"         pattern:"^[+-]?[0-9]+$"`
	OnHoldMinor           string `json:"on_hold_minor,omitempty"           pattern:"^[+-]?[0-9]+$"`
	UsedMinor             string `json:"used_minor,omitempty"              pattern:"^[+-]?[0-9]+$"`
	StatementBalanceMinor string `json:"statement_balance_minor,omitempty" pattern:"^[+-]?[0-9]+$"`
	StatementOn           string `format:"date"                            json:"statement_on,omitempty"`
	DueOn                 string `format:"date"                            json:"due_on,omitempty"`
}

func applyCreditCard(
	w http.ResponseWriter,
	accountKind string,
	metadata string,
	request *creditCardRequest,
) (string, bool) {
	if request == nil {
		return metadata, true
	}

	if accountKind != "liability" {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput,
			"credit_card is only accepted on a liability account")

		return "", false
	}

	merged, err := mergeCreditCard(metadata, *request)
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, codeInvalidInput, err.Error())

		return "", false
	}

	return merged, true
}

func mergeCreditCard(metadata string, request creditCardRequest) (string, error) {
	object := map[string]json.RawMessage{}

	if metadata != "" {
		if err := json.Unmarshal([]byte(metadata), &object); err != nil {
			return "", fmt.Errorf("metadata: %w", err)
		}
	}

	stored, err := normaliseCreditCard(request)
	if err != nil {
		return "", err
	}

	if stored == (creditCardStored{}) {
		delete(object, creditCardMetadataKey)
	} else {
		raw, marshalErr := json.Marshal(stored)
		if marshalErr != nil {
			return "", fmt.Errorf("credit card: %w", marshalErr)
		}

		object[creditCardMetadataKey] = raw
	}

	if len(object) == 0 {
		return "", nil
	}

	raw, err := json.Marshal(object)
	if err != nil {
		return "", fmt.Errorf("metadata: %w", err)
	}

	return normalizeMetadata(json.RawMessage(raw))
}

func normaliseCreditCard(request creditCardRequest) (creditCardStored, error) {
	var stored creditCardStored

	moneyFields := []struct {
		name   string
		raw    string
		target *string
	}{
		{"limit_minor", request.LimitMinor, &stored.LimitMinor},
		{"available_minor", request.AvailableMinor, &stored.AvailableMinor},
		{"on_hold_minor", request.OnHoldMinor, &stored.OnHoldMinor},
		{"used_minor", request.UsedMinor, &stored.UsedMinor},
		{"statement_balance_minor", request.StatementBalanceMinor, &stored.StatementBalanceMinor},
	}

	for _, field := range moneyFields {
		value, err := normaliseCardMoney(field.name, field.raw)
		if err != nil {
			return creditCardStored{}, err
		}

		*field.target = value
	}

	dayFields := []struct {
		name   string
		raw    string
		target *string
	}{
		{"statement_on", request.StatementOn, &stored.StatementOn},
		{"due_on", request.DueOn, &stored.DueOn},
	}

	for _, field := range dayFields {
		value, err := normaliseCardDay(field.name, field.raw)
		if err != nil {
			return creditCardStored{}, err
		}

		*field.target = value
	}

	return stored, nil
}

func normaliseCardMoney(name, raw string) (string, error) {
	if raw == "" {
		return "", nil
	}

	value, err := validating.Money(raw, name)
	if err != nil {
		return "", err
	}

	if value < 0 {
		return "", fmt.Errorf("%s must not be negative", name)
	}

	return strconv.FormatInt(value, 10), nil
}

func normaliseCardDay(name, raw string) (string, error) {
	if raw == "" {
		return "", nil
	}

	parsed, err := validating.Day(raw, name)
	if err != nil {
		return "", err
	}

	return parsed.Format("2006-01-02"), nil
}

func creditCardValue(metadata string) *creditCardResponse {
	if metadata == "" {
		return nil
	}

	var object map[string]json.RawMessage
	if err := json.Unmarshal([]byte(metadata), &object); err != nil {
		return nil
	}

	raw, ok := object[creditCardMetadataKey]
	if !ok {
		return nil
	}

	var stored creditCardStored
	if err := json.Unmarshal(raw, &stored); err != nil {
		return nil
	}

	response := creditCardResponse(stored)

	if response.UsedMinor == "" && response.LimitMinor != "" && response.AvailableMinor != "" {
		limit, _ := strconv.ParseInt(response.LimitMinor, 10, 64)
		available, _ := strconv.ParseInt(response.AvailableMinor, 10, 64)

		onHold, _ := strconv.ParseInt(response.OnHoldMinor, 10, 64)
		if used := limit - available - onHold; used >= 0 {
			response.UsedMinor = strconv.FormatInt(used, 10)
		}
	}

	return &response
}
