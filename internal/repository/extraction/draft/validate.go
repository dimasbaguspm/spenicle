package draft

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/repository/extraction"
)

var (
	integerPattern  = regexp.MustCompile(`^-?\d+$`)
	currencyPattern = regexp.MustCompile(`^[A-Z]{3}$`)
	quantityPattern = regexp.MustCompile(`^\d+$`)
)

const (
	dayFormat                = "2006-01-02"
	maxDayLength             = 10
	maxMerchantLength        = 200
	maxCurrencyLength        = 3
	maxPaymentMethodLength   = 100
	maxReferenceLength       = 200
	maxItemDescriptionLength = 500
)

var (
	errNotAnObject   = errors.New("answer is not a JSON object")
	errMissingObject = errors.New("answer has no JSON object")
)

// ExtractJSON pulls one JSON object out of a model answer, tolerating a code fence or
// surrounding prose that compatible providers sometimes add.
func ExtractJSON(content string) (json.RawMessage, error) {
	trimmed := strings.TrimSpace(content)
	if trimmed == "" {
		return nil, errMissingObject
	}

	if strings.HasPrefix(trimmed, "```") {
		if newline := strings.IndexByte(trimmed, '\n'); newline >= 0 {
			trimmed = trimmed[newline+1:]
		}

		trimmed = strings.TrimSuffix(strings.TrimSpace(trimmed), "```")
	}

	start := strings.IndexByte(trimmed, '{')

	end := strings.LastIndexByte(trimmed, '}')

	if start < 0 || end < start {
		return nil, errMissingObject
	}

	raw := json.RawMessage(strings.TrimSpace(trimmed[start : end+1]))

	var object map[string]json.RawMessage
	if err := json.Unmarshal(raw, &object); err != nil || object == nil {
		return nil, fmt.Errorf("%w: %w", errNotAnObject, err)
	}

	return raw, nil
}

// Validate checks an answer against the draft contract without rewriting it. The caller
// stores the bytes it received; every mismatch becomes a violation for the review screen.
func Validate(raw json.RawMessage) (bool, []extraction.Violation) {
	var object map[string]any

	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.UseNumber()

	if err := decoder.Decode(&object); err != nil || object == nil {
		return false, []extraction.Violation{{Pointer: "", Error: "data must be a JSON object"}}
	}

	var violations []extraction.Violation

	validateRequired(object, &violations)
	validateOptional(object, &violations)
	validateItems(object, &violations)

	return len(violations) == 0, violations
}

func validateRequired(object map[string]any, violations *[]extraction.Violation) {
	if text, ok := requiredString(object, "merchant", maxMerchantLength, violations); ok &&
		strings.TrimSpace(text) == "" {
		addViolation(violations, "/merchant", "must not be empty")
	}

	if text, ok := requiredString(object, "occurred_on", maxDayLength, violations); ok {
		if _, err := time.Parse(dayFormat, text); err != nil || !dayPattern(text) {
			addViolation(violations, "/occurred_on", "must be a calendar day as YYYY-MM-DD")
		}
	}

	if text, ok := requiredString(object, "currency", maxCurrencyLength, violations); ok &&
		!currencyPattern.MatchString(text) {
		addViolation(violations, "/currency", "must be an uppercase ISO 4217 code")
	}

	if text, ok := requiredString(object, "total", 0, violations); ok && !integerPattern.MatchString(text) {
		addViolation(violations, "/total", "must be an integer string in minor units")
	}
}

func validateOptional(object map[string]any, violations *[]extraction.Violation) {
	for _, field := range []string{"subtotal", "tax"} {
		if text, ok := optionalString(object, field, 0, violations); ok && !integerPattern.MatchString(text) {
			addViolation(violations, "/"+field, "must be an integer string in minor units")
		}
	}

	_, _ = optionalString(object, "payment_method", maxPaymentMethodLength, violations)
	_, _ = optionalString(object, "reference", maxReferenceLength, violations)
}

func validateItems(object map[string]any, violations *[]extraction.Violation) {
	value, present := object["items"]
	if !present {
		return
	}

	items, ok := value.([]any)
	if !ok {
		addViolation(violations, "/items", "must be an array")

		return
	}

	for index, rawItem := range items {
		item, isObject := rawItem.(map[string]any)
		pointer := fmt.Sprintf("/items/%d", index)

		if !isObject {
			addViolation(violations, pointer, "must be an object")

			continue
		}

		if text, ok := itemString(item, "description", maxItemDescriptionLength, pointer, violations); !ok ||
			strings.TrimSpace(text) == "" {
			if ok {
				addViolation(violations, pointer+"/description", "must not be empty")
			}
		}

		if amount, ok := itemString(item, "amount", 0, pointer, violations); ok &&
			!integerPattern.MatchString(amount) {
			addViolation(violations, pointer+"/amount", "must be an integer string in minor units")
		}

		validateQuantity(item, pointer, violations)
	}
}

func validateQuantity(item map[string]any, pointer string, violations *[]extraction.Violation) {
	value, present := item["quantity"]
	if !present {
		return
	}

	number, ok := value.(json.Number)
	if !ok || !quantityPattern.MatchString(number.String()) || number.String() == "0" {
		addViolation(violations, pointer+"/quantity", "must be an integer of at least 1")
	}
}

func requiredString(
	object map[string]any,
	field string,
	maxLength int,
	violations *[]extraction.Violation,
) (string, bool) {
	value, present := object[field]
	if !present {
		addViolation(violations, "/"+field, "is required")

		return "", false
	}

	return readString(value, "/"+field, maxLength, violations)
}

func optionalString(
	object map[string]any,
	field string,
	maxLength int,
	violations *[]extraction.Violation,
) (string, bool) {
	value, present := object[field]
	if !present {
		return "", false
	}

	return readString(value, "/"+field, maxLength, violations)
}

func itemString(
	item map[string]any,
	field string,
	maxLength int,
	pointer string,
	violations *[]extraction.Violation,
) (string, bool) {
	value, present := item[field]
	if !present {
		addViolation(violations, pointer+"/"+field, "is required")

		return "", false
	}

	return readString(value, pointer+"/"+field, maxLength, violations)
}

func readString(
	value any,
	pointer string,
	maxLength int,
	violations *[]extraction.Violation,
) (string, bool) {
	text, ok := value.(string)
	if !ok {
		addViolation(violations, pointer, "must be a string")

		return "", false
	}

	if maxLength > 0 && len([]rune(text)) > maxLength {
		addViolation(violations, pointer, fmt.Sprintf("must be at most %d characters", maxLength))

		return "", false
	}

	return text, true
}

func addViolation(violations *[]extraction.Violation, pointer, message string) {
	*violations = append(*violations, extraction.Violation{Pointer: pointer, Error: message})
}

func dayPattern(text string) bool {
	if len(text) != maxDayLength || text[4] != '-' || text[7] != '-' {
		return false
	}

	for index, char := range text {
		if index == 4 || index == 7 {
			continue
		}

		if char < '0' || char > '9' {
			return false
		}
	}

	return true
}
