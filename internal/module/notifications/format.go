package notifications

import (
	"strconv"
	"strings"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func FormatMoney(minor int64, code string) string {
	currency, err := entity.CurrencyByCode(code)
	if err != nil {
		return strconv.FormatInt(minor, 10) + " " + strings.ToUpper(strings.TrimSpace(code))
	}

	negative := minor < 0

	value := minor
	if negative {
		value = -value
	}

	digits := strconv.FormatInt(value, 10)

	units := int(currency.MinorUnits)
	if units > 0 && len(digits) <= units {
		digits = strings.Repeat("0", units+1-len(digits)) + digits
	}

	whole, fraction := digits, ""
	if units > 0 {
		whole, fraction = digits[:len(digits)-units], digits[len(digits)-units:]
	}

	separator := ","
	if units == 0 {
		separator = "."
	}

	whole = groupDigits(whole, separator)

	figure := whole
	if fraction != "" {
		figure += "." + fraction
	}

	prefix := currency.Symbol
	if prefix == "" {
		prefix = currency.Code + " "
	}

	if negative {
		return "-" + prefix + figure
	}

	return prefix + figure
}

func groupDigits(digits, separator string) string {
	if len(digits) <= 3 {
		return digits
	}

	var out strings.Builder

	lead := len(digits) % 3
	if lead > 0 {
		out.WriteString(digits[:lead])
	}

	for index := lead; index < len(digits); index += 3 {
		if out.Len() > 0 {
			out.WriteString(separator)
		}

		out.WriteString(digits[index : index+3])
	}

	return out.String()
}
