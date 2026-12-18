package handlers

import (
	"context"
	"fmt"
	"net/http"
	"slices"
	"strings"

	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

type setupAccountRequest struct {
	Name                string `json:"name"                  validate:"required,max=80"`
	Kind                string `json:"kind"                  validate:"required,accountkind"`
	OpeningBalanceMinor string `json:"opening_balance_minor" pattern:"^[+-]?[0-9]+$"         validate:"required,money"`
}

type setupRequest struct {
	Name         string                `json:"name"          maxLength:"80"                    minLength:"1" validate:"required,min=1,max=80"`
	Password     string                `json:"password"      maxLength:"200"                   minLength:"8"`
	BaseCurrency string                `json:"base_currency" maxLength:"3"                     minLength:"3" validate:"omitempty,currency"`
	Accounts     []setupAccountRequest `json:"accounts"      validate:"omitempty,max=100,dive"`
}

// @Summary     Finish onboarding: name the owner, set the password, choose the base currency, post the opening balances
// @Description Root only, and it completes once. It names the owner and sets their PBKDF2 hash, locks the base currency and every opening balance, and posts each opening balance as one balanced entry against an `Opening balance` equity account. A second call is `409 base_currency_locked`. The password it sets replaces the one the process generated at first boot and printed once.
// @Tags        settings
// @Accept      json
// @Param       body body setupRequest true "the request body"
// @Produce     json
// @Success     200 {object} settingsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody "empty_setup, unknown_currency, unsupported_currency, weak_password"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/setup [post]
func (s *Server) Setup(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Setup.Post")
	defer endSpan()

	var request setupRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	if request.BaseCurrency == "" {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "empty_setup",
			"send base_currency to open the ledger")

		return
	}

	supported, pricedErr := s.deps.Rates.Supported(ctx)
	if pricedErr != nil {
		s.writeClassified(ctx, w, pricedErr)

		return
	}

	// the base is locked here, and every foreign entry is priced through the stored sheet: a
	// currency that sheet does not carry would leave the ledger unable to convert anything
	base := strings.ToUpper(request.BaseCurrency)
	if len(supported) > 0 && !slices.Contains(supported, base) {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "unsupported_currency",
			"no "+base+" rate on the stored sheet: pick a currency the sheet carries")

		return
	}

	accounts := make([]entity.OpeningAccount, 0, len(request.Accounts))
	for _, account := range request.Accounts {
		amount, err := validating.Money(account.OpeningBalanceMinor, "opening_balance_minor")
		if err != nil {
			writeInvalid(w, err)
			return
		}

		accounts = append(accounts, entity.OpeningAccount{
			Name: account.Name, Kind: account.Kind, AmountMinor: amount,
		})
	}

	settings, err := s.deps.Settings.Setup(ctx, request.Name, request.Password,
		request.BaseCurrency, accounts)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	if syncErr := s.syncSetupOwner(ctx, r); syncErr != nil {
		s.InternalError(ctx, w, syncErr)

		return
	}

	s.writeSettings(ctx, w, settings)
}

func (s *Server) syncSetupOwner(ctx context.Context, r *http.Request) error {
	if s.deps.Databases == nil {
		return nil
	}

	owner, _, err := s.deps.Auth.User(ctx)
	if err != nil {
		return err
	}

	if syncErr := s.deps.Databases.SyncName(ctx, databaseSlug(r), owner.Name); syncErr != nil {
		return fmt.Errorf("sync owner name: %w", syncErr)
	}

	if syncErr := s.deps.Databases.SyncPassword(ctx, databaseSlug(r), owner.PasswordHash); syncErr != nil {
		return fmt.Errorf("sync owner password: %w", syncErr)
	}

	return nil
}
