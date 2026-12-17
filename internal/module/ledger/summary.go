package ledger

import (
	"context"
	"strconv"
	"strings"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
)

func (s *Service) EntrySummary(ctx context.Context, entry entity.Entry) string {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Ledger.EntrySummary")
	defer endSpan()

	accounts := make(map[string]entity.Account, len(entry.Postings))

	for _, posting := range entry.Postings {
		account, found, err := s.accountFor(ctx, posting.AccountRef)
		if err == nil && found {
			accounts[posting.AccountRef] = account
		}
	}

	amount := ""

	shown := shownPosting(entry.Postings, accounts)
	if shown != nil {
		amount = notifications.FormatMoney(absMinor(shown.AmountMinor), entry.Currency)
	}

	title := ""

	if entry.PayeeRef != "" && s.payees != nil {
		if payee, found, err := s.payees.PayeeByRef(ctx, entry.PayeeRef); err == nil && found {
			title = strings.TrimSpace(payee.Name)
		}
	}

	if title == "" {
		title = strings.TrimSpace(entry.Note)
	}

	line1 := amount
	if title != "" {
		if line1 != "" {
			line1 += " · "
		}

		line1 += title
	}

	line2 := entrySecondLine(entry.Postings, accounts)

	return joinSummary(line1, line2)
}

func shownPosting(postings []entity.Posting, accounts map[string]entity.Account) *entity.Posting {
	var first *entity.Posting

	for index := range postings {
		posting := &postings[index]

		account, ok := accounts[posting.AccountRef]
		if ok && account.Kind == constant.AccountKindEquity {
			continue
		}

		if ok && isMoneyKind(account.Kind) {
			if first == nil || posting.AmountMinor < 0 {
				first = posting
			}

			if posting.AmountMinor < 0 {
				return posting
			}
		}
	}

	if first != nil {
		return first
	}

	if len(postings) > 0 {
		return &postings[0]
	}

	return nil
}

type moneyLeg struct {
	name   string
	amount int64
}

func entrySecondLine(postings []entity.Posting, accounts map[string]entity.Account) string {
	categories, money := collectLegs(postings, accounts)

	if len(money) >= 2 {
		return transferLine(money)
	}

	return categoryLine(categories, money)
}

func collectLegs(
	postings []entity.Posting,
	accounts map[string]entity.Account,
) ([]string, []moneyLeg) {
	var (
		categories []string
		money      []moneyLeg
	)

	for _, posting := range postings {
		account, ok := accounts[posting.AccountRef]
		if !ok || account.Name == "" {
			continue
		}

		switch account.Kind {
		case constant.AccountKindExpense, constant.AccountKindIncome:
			categories = append(categories, account.Name)
		case constant.AccountKindAsset, constant.AccountKindLiability:
			money = append(money, moneyLeg{name: account.Name, amount: posting.AmountMinor})
		}
	}

	return categories, money
}

func transferLine(money []moneyLeg) string {
	source, target := money[0], money[1]
	for _, leg := range money {
		if leg.amount < 0 {
			source = leg

			break
		}
	}

	for _, leg := range money {
		if leg.name != source.name {
			target = leg

			break
		}
	}

	return source.name + " → " + target.name
}

func categoryLine(categories []string, money []moneyLeg) string {
	category := ""
	if len(categories) > 0 {
		category = categories[0]
		if rest := len(categories) - 1; rest > 0 {
			category += " +" + strconv.Itoa(rest)
		}
	}

	account := ""
	if len(money) == 1 {
		account = money[0].name
	}

	if category != "" && account != "" {
		return category + " · " + account
	}

	if category != "" {
		return category
	}

	if account != "" {
		return account
	}

	return ""
}

func isMoneyKind(kind string) bool {
	return kind == constant.AccountKindAsset || kind == constant.AccountKindLiability
}

func absMinor(minor int64) int64 {
	if minor < 0 {
		return -minor
	}

	return minor
}

func joinSummary(first, second string) string {
	if first == "" {
		return second
	}

	if second == "" {
		return first
	}

	return first + "\n" + second
}
