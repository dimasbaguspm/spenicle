package ledger

import (
	"strconv"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func samePostings(original []entity.Posting, sent []PostingInput, built []entity.Posting) bool {
	if len(original) != len(built) {
		return false
	}

	sentRates := make(map[string]string, len(sent))

	for _, posting := range sent {
		if posting.FXRate != "" {
			sentRates[postingKey(posting.AccountRef, posting.AmountMinor)] = posting.FXRate
		}
	}

	counts := make(map[string]int, len(original))

	for _, posting := range original {
		key := postingKey(posting.AccountRef, posting.AmountMinor)

		if rate, ok := sentRates[key]; ok && rate != posting.FXRate {
			return false
		}

		counts[key]++
	}

	for _, posting := range built {
		key := postingKey(posting.AccountRef, posting.AmountMinor)

		if counts[key] == 0 {
			return false
		}

		counts[key]--
	}

	return true
}

func postingKey(accountRef string, amountMinor int64) string {
	return accountRef + "|" + strconv.FormatInt(amountMinor, 10)
}

func correctionPostings(original entity.Entry, sent []PostingInput) []PostingInput {
	if len(sent) > 0 {
		return sent
	}

	postings := make([]PostingInput, 0, len(original.Postings))

	for _, posting := range original.Postings {
		postings = append(postings, PostingInput{
			AccountRef:  posting.AccountRef,
			AmountMinor: posting.AmountMinor,
			FXRate:      posting.FXRate,
			FXRateDate:  posting.FXRateDate,
		})
	}

	return postings
}

func correctionReason(reason, ref string) string {
	if reason != "" {
		return reason
	}

	return "corrected " + ref
}
