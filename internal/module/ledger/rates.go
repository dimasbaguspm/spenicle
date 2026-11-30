package ledger

import (
	"fmt"
	"math/big"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

func balanceBase(postings []entity.Posting, native, base entity.Currency) ([]entity.Posting, error) {
	nativeSum := new(big.Int)
	baseSum := new(big.Int)
	largest := -1
	largestAmount := new(big.Int)

	for index, posting := range postings {
		amount := big.NewInt(posting.AmountMinor)
		nativeSum.Add(nativeSum, amount)
		baseSum.Add(baseSum, big.NewInt(posting.BaseAmountMinor))

		magnitude := new(big.Int).Abs(amount)
		if largest < 0 || magnitude.Cmp(largestAmount) > 0 {
			largest = index
			largestAmount = magnitude
		}
	}

	if nativeSum.Sign() != 0 {
		return nil, fmt.Errorf("%w: native sum %s", entity.ErrZeroSum, nativeSum.String())
	}

	if baseSum.Sign() == 0 {
		return postings, nil
	}

	if largest < 0 || native.Code == base.Code {
		return nil, fmt.Errorf("%w: cannot balance base rounding", entity.ErrInvalidPostings)
	}

	adjusted := new(big.Int).Sub(big.NewInt(postings[largest].BaseAmountMinor), baseSum)

	value, err := entity.CheckedMinor(adjusted)
	if err != nil {
		return nil, fmt.Errorf("posting %d: %w", largest, err)
	}

	postings[largest].BaseAmountMinor = value

	return postings, nil
}

func convertWith(
	posting *entity.Posting,
	input PostingInput,
	rateText, source, rateDate string,
	native, base entity.Currency,
) error {
	rate, err := entity.ParseRate(rateText)
	if err != nil {
		return err
	}

	baseAmount, err := entity.ConvertBase(input.AmountMinor, native, base, rate)
	if err != nil {
		return err
	}

	posting.BaseAmountMinor = baseAmount
	posting.FXRate = rateText
	posting.FXSource = source

	if rateDate != "" {
		posting.FXRateDate = rateDate
	}

	return nil
}

const (
	eurCode            = "EUR"
	crossRatePrecision = 12
)

func noRate(native, base string, on time.Time) error {
	return fmt.Errorf("%w: no %s to %s rate on %s",
		entity.ErrInvalidRate, native, base, on.Format(constant.DateLayout))
}

func sameDay(left, right time.Time) bool {
	return left.Format(constant.DateLayout) == right.Format(constant.DateLayout)
}

func olderDay(left, right time.Time) time.Time {
	if left.Before(right) {
		return left
	}

	return right
}
