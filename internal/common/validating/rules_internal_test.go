package validating

import "testing"

func TestAuditLifecycleVocabulary(t *testing.T) {
	cases := []struct {
		name  string
		tag   string
		value string
		want  bool
	}{
		{name: "system kind", tag: "auditkind", value: "system", want: true},
		{name: "start action", tag: "auditaction", value: "start", want: true},
		{name: "unknown kind", tag: "auditkind", value: "process", want: false},
		{name: "unknown action", tag: "auditaction", value: "stop", want: false},
		{name: "a timestamp", tag: "timestamp", value: "2026-04-15T09:00:00Z", want: true},
		{name: "a date is not a timestamp", tag: "timestamp", value: "2026-04-15", want: false},
		{name: "an empty timestamp", tag: "timestamp", value: "", want: false},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			err := Var(testCase.value, testCase.tag)
			if got := err == nil; got != testCase.want {
				t.Fatalf("Var(%q, %q) valid = %t, want %t (%v)",
					testCase.value, testCase.tag, got, testCase.want, err)
			}
		})
	}
}

func TestEveryTagRuleAcceptsItsVocabularyAndRefusesTheRest(t *testing.T) {
	tests := []struct {
		name  string
		tag   string
		value string
		want  bool
	}{
		{name: "a known currency", tag: "currency", value: "IDR", want: true},
		{name: "a currency in lower case is still known", tag: "currency", value: "idr", want: true},
		{name: "an invented currency", tag: "currency", value: "XYZ", want: false},
		{name: "a currency longer than three letters", tag: "currency", value: "IDRS", want: false},
		{name: "approve is a capture action", tag: "captureaction", value: "approve", want: true},
		{name: "delete is not a capture action", tag: "captureaction", value: "delete", want: false},
		{name: "a minor-unit integer", tag: "money", value: "-1250", want: true},
		{name: "a decimal amount is not minor units", tag: "money", value: "12.50", want: false},
		{name: "the smallest representable amount is refused", tag: "money", value: "-9223372036854775808", want: false},
		{name: "a date", tag: "datestr", value: "2026-02-14", want: true},
		{name: "a date with a stray space", tag: "datestr", value: " 2026-02-14 ", want: true},
		{name: "a date in another order", tag: "datestr", value: "14/02/2026", want: false},
		{name: "an empty date is not a date", tag: "datestr", value: "", want: false},
		{name: "a bare date is a moment", tag: "momentstr", value: "2026-02-14", want: true},
		{name: "a date-time is a moment", tag: "momentstr", value: "2026-02-14T09:30:00Z", want: true},
		{name: "an empty moment", tag: "momentstr", value: "", want: false},
		{name: "an exact decimal rate", tag: "rate", value: "0.00745", want: true},
		{name: "a rate that is not a number", tag: "rate", value: "half", want: false},
		{name: "a share capture", tag: "capturekind", value: "share", want: true},
		{name: "an invented capture kind", tag: "capturekind", value: "telepathy", want: false},
		{name: "the statement source", tag: "source", value: "statement", want: true},
		{name: "an invented source", tag: "source", value: "carrier-pigeon", want: false},
		{name: "a comma-separated source list", tag: "sourcelist", value: "manual, statement", want: true},
		{name: "a source list with an invented member", tag: "sourcelist", value: "manual, carrier-pigeon", want: false},
		{name: "a dashless ref", tag: "ref", value: "0123456789abcdef0123456789abcdef", want: true},
		{name: "an empty ref is allowed by the tag", tag: "ref", value: "", want: true},
		{name: "a dashed uuid is not a ref", tag: "ref", value: "01234567-89ab-cdef-0123-456789abcdef", want: false},
		{name: "an upper-case ref is not a ref", tag: "ref", value: "0123456789ABCDEF0123456789ABCDEF", want: false},
		{name: "a ref one character short", tag: "ref", value: "0123456789abcdef0123456789abcde", want: false},
		{name: "a sha256 icon hash", tag: "sha256hex", value: "a27a951e8428f333a866060ce700358c4d8e8d31c2931ec0c4a89756c0ef5ac0", want: true},
		{name: "an upper-case sha256 hash is not accepted", tag: "sha256hex", value: "A27A951E8428F333A866060CE700358C4D8E8D31C2931EC0C4A89756C0EF5AC0", want: false},
		{name: "a ref list", tag: "reflist", value: "0123456789abcdef0123456789abcdef, fedcba9876543210fedcba9876543210", want: true},
		{name: "a ref list with a stray member", tag: "reflist", value: "0123456789abcdef0123456789abcdef, nope", want: false},
		{name: "an asset account", tag: "accountkind", value: "asset", want: true},
		{name: "an invented account kind", tag: "accountkind", value: "crypto", want: false},
		{name: "a monthly cadence", tag: "cadence", value: "monthly", want: true},
		{name: "an invented cadence", tag: "cadence", value: "fortnightly", want: false},
		{name: "a draft import", tag: "importstatus", value: "draft", want: true},
		{name: "an invented import status", tag: "importstatus", value: "pending", want: false},
		{name: "an accepted row", tag: "importrowstatus", value: "accepted", want: true},
		{name: "a skipped row is a row status", tag: "importrowstatus", value: "skipped", want: true},
		{name: "an invented row status", tag: "importrowstatus", value: "approved", want: false},
		{name: "a paused rule", tag: "recurringstate", value: "paused", want: true},
		{name: "an invented rule state", tag: "recurringstate", value: "stopped", want: false},
		{name: "a next-business-day shift", tag: "shift", value: "next", want: true},
		{name: "an invented shift", tag: "shift", value: "sideways", want: false},
		{name: "a pending capture", tag: "capturestatus", value: "pending", want: true},
		{name: "an invented capture status", tag: "capturestatus", value: "read", want: false},
		{name: "a comma-separated capture status list", tag: "capturestatuslist", value: "pending, approved", want: true},
		{name: "a capture status list with an invented member", tag: "capturestatuslist", value: "pending, read", want: false},
		{name: "a ready export", tag: "exportstatus", value: "ready", want: true},
		{name: "an invented export status", tag: "exportstatus", value: "sending", want: false},
		{name: "a write scope", tag: "scope", value: "entries:write", want: true},
		{name: "a wildcard scope", tag: "scope", value: "*", want: true},
		{name: "an invented scope", tag: "scope", value: "everything", want: false},
		{name: "a known rule field", tag: "rulefield", value: "note", want: true},
		{name: "an invented rule field", tag: "rulefield", value: "colour", want: false},
		{name: "a prefix rule match", tag: "rulematch", value: "prefix", want: true},
		{name: "an invented rule match", tag: "rulematch", value: "fuzzy", want: false},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			err := Var(testCase.value, testCase.tag)
			if got := err == nil; got != testCase.want {
				t.Fatalf("Var(%q, %q) valid = %t, want %t (%v)",
					testCase.value, testCase.tag, got, testCase.want, err)
			}
		})
	}
}
