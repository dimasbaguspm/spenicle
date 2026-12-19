package google

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/common/validating"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const (
	stateTTL        = 10 * time.Minute
	signInNonceSize = 16
)

type Service struct {
	settings   SettingStore
	sealer     seal.Sealer
	authorizer Authorizer
	clock      TimeSource
}

func New(
	settings SettingStore,
	sealer seal.Sealer,
	authorizer Authorizer,
	clock TimeSource,
) *Service {
	return &Service{settings: settings, sealer: sealer, authorizer: authorizer, clock: clock}
}

var _ Contract = (*Service)(nil)

type clientInput struct {
	ClientID     string `validate:"required,min=8,max=200"`
	ClientSecret string `validate:"required,min=8,max=200"`
}

type clientRecord struct {
	ClientID     string `json:"client_id"`
	ClientSecret string `json:"client_secret"`
}

type signInRecord struct {
	Sub      string `json:"sub,omitempty"`
	Email    string `json:"email,omitempty"`
	LinkedAt string `json:"linked_at,omitempty"`
}

func (s *Service) Status(ctx context.Context) (Status, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.Status")
	defer endSpan()

	configured, err := s.ClientConfigured(ctx)
	if err != nil {
		return Status{}, err
	}

	record, err := s.loadSignIn(ctx)
	if err != nil {
		return Status{}, err
	}

	return Status{
		ClientConfigured: configured,
		Linked:           record.Sub != "",
		Email:            record.Email,
		LinkedAt:         record.LinkedAt,
	}, nil
}

func (s *Service) ClientConfigured(ctx context.Context) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.ClientConfigured")
	defer endSpan()

	_, err := s.loadClient(ctx)
	if errors.Is(err, ErrClientMissing) {
		return false, nil
	}

	return err == nil, err
}

func (s *Service) SaveClient(ctx context.Context, clientID, clientSecret string) (Status, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.SaveClient")
	defer endSpan()

	in := clientInput{
		ClientID:     strings.TrimSpace(clientID),
		ClientSecret: strings.TrimSpace(clientSecret),
	}
	if err := validating.Struct(in); err != nil {
		return Status{}, fmt.Errorf("%w: %w", ErrClientMissing, err)
	}

	if err := s.storeClient(ctx, clientRecord(in)); err != nil {
		return Status{}, err
	}

	return s.Status(ctx)
}

func (s *Service) StartMailbox(
	ctx context.Context,
	redirectURL string,
) (entity.OAuthAuthorization, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.StartMailbox")
	defer endSpan()

	client, err := s.loadClient(ctx)
	if err != nil {
		return entity.OAuthAuthorization{}, err
	}

	redirect := strings.TrimSpace(redirectURL)
	if redirect == "" {
		return entity.OAuthAuthorization{}, fmt.Errorf("%w: redirect_url is required", ErrClientMissing)
	}

	return s.authorize(client, purposeMailbox, redirect, s.authorizer.Scopes(), false)
}

func (s *Service) CompleteMailbox(
	ctx context.Context, code, state, stateCookie, redirectURL string,
) (entity.OAuthGrant, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.CompleteMailbox")
	defer endSpan()

	if !s.validState(purposeMailbox, state, stateCookie, s.clock.Now()) {
		return entity.OAuthGrant{}, ErrStateInvalid
	}

	return s.exchange(ctx, code, strings.TrimSpace(redirectURL))
}

func (s *Service) Refresh(ctx context.Context, refreshToken string) (entity.OAuthGrant, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.Refresh")
	defer endSpan()

	client, err := s.loadClient(ctx)
	if err != nil {
		return entity.OAuthGrant{}, err
	}

	return s.authorizer.Refresh(ctx, RefreshParams{
		ClientID:     client.ClientID,
		ClientSecret: client.ClientSecret,
		RefreshToken: refreshToken,
	})
}

func (s *Service) Revoke(ctx context.Context, token string) error {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.Revoke")
	defer endSpan()

	return s.authorizer.Revoke(ctx, token)
}

func (s *Service) StartSignIn(
	ctx context.Context,
	purpose, redirectURL string,
) (entity.OAuthAuthorization, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.StartSignIn")
	defer endSpan()

	if purpose != purposeLogin && purpose != purposeLink {
		return entity.OAuthAuthorization{}, fmt.Errorf("%w: unknown purpose", ErrSignInFailed)
	}

	client, err := s.loadClient(ctx)
	if err != nil {
		return entity.OAuthAuthorization{}, err
	}

	return s.authorize(client, purpose, strings.TrimSpace(redirectURL),
		[]string{"openid", "email", "profile"}, true)
}

func (s *Service) CompleteSignIn(
	ctx context.Context,
	in SignInCompleteInput,
) (entity.OAuthGrant, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.CompleteSignIn")
	defer endSpan()

	if !s.validState(in.Purpose, in.State, in.StateCookie, s.clock.Now()) {
		return entity.OAuthGrant{}, ErrStateInvalid
	}

	grant, err := s.exchange(ctx, in.Code, strings.TrimSpace(in.RedirectURL))
	if err != nil {
		return entity.OAuthGrant{}, err
	}

	if grant.Sub == "" {
		return entity.OAuthGrant{}, fmt.Errorf("%w: google returned no subject", ErrSignInFailed)
	}

	return grant, nil
}

func (s *Service) SignInMatches(ctx context.Context, sub string) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.SignInMatches")
	defer endSpan()

	record, err := s.loadSignIn(ctx)
	if err != nil {
		return false, err
	}

	return record.Sub != "" && subtle.ConstantTimeCompare([]byte(record.Sub), []byte(sub)) == 1, nil
}

func (s *Service) SaveSignIn(ctx context.Context, grant entity.OAuthGrant) (Status, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.SaveSignIn")
	defer endSpan()

	if grant.Sub == "" {
		return Status{}, fmt.Errorf("%w: no google subject", ErrSignInFailed)
	}

	//nolint:gosec // G117: sealed before storage, never logged
	encoded, err := json.Marshal(signInRecord{
		Sub:      grant.Sub,
		Email:    grant.Account,
		LinkedAt: s.clock.Now().Format(constant.TimestampLayout),
	})
	if err != nil {
		return Status{}, fmt.Errorf("encode google sign-in: %w", err)
	}

	sealed, err := s.sealer.Seal(ctx, encoded)
	if err != nil {
		return Status{}, fmt.Errorf("seal google sign-in: %w", err)
	}

	if err := s.settings.SetSetting(ctx, constant.SettingGoogleSignIn, sealed); err != nil {
		return Status{}, fmt.Errorf("store google sign-in: %w", err)
	}

	return s.Status(ctx)
}

func (s *Service) ClearSignIn(ctx context.Context) (Status, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Google.ClearSignIn")
	defer endSpan()

	sealed, err := s.sealer.Seal(ctx, []byte("{}"))
	if err != nil {
		return Status{}, fmt.Errorf("seal google sign-in: %w", err)
	}

	if err := s.settings.SetSetting(ctx, constant.SettingGoogleSignIn, sealed); err != nil {
		return Status{}, fmt.Errorf("clear google sign-in: %w", err)
	}

	return s.Status(ctx)
}

// StatePurpose reads the purpose out of a Google OAuth state. Anything that is not a
// recognised Google state answers login so a forged callback lands on the login error.
func StatePurpose(state string) string {
	purpose, _, found := strings.Cut(state, ".")
	if !found {
		return purposeLogin
	}

	if purpose != purposeMailbox && purpose != purposeLink {
		return purposeLogin
	}

	return purpose
}

func (s *Service) authorize(
	client clientRecord,
	purpose, redirect string,
	scopes []string,
	login bool,
) (entity.OAuthAuthorization, error) {
	state, err := s.signState(purpose, s.clock.Now())
	if err != nil {
		return entity.OAuthAuthorization{}, err
	}

	return entity.OAuthAuthorization{
		State: state,
		AuthorizeURL: s.authorizer.Authorize(AuthorizeParams{
			ClientID:    client.ClientID,
			RedirectURL: redirect,
			State:       state,
			Scopes:      scopes,
			Login:       login,
		}),
	}, nil
}

func (s *Service) exchange(ctx context.Context, code, redirect string) (entity.OAuthGrant, error) {
	client, err := s.loadClient(ctx)
	if err != nil {
		return entity.OAuthGrant{}, err
	}

	grant, err := s.authorizer.Exchange(ctx, ExchangeParams{
		ClientID:     client.ClientID,
		ClientSecret: client.ClientSecret,
		RedirectURL:  redirect,
		Code:         code,
	})
	if err != nil {
		return entity.OAuthGrant{}, err
	}

	return grant, nil
}

func (s *Service) loadClient(ctx context.Context) (clientRecord, error) {
	sealed, found, err := s.settings.Setting(ctx, constant.SettingGoogleClient)
	if err != nil {
		return clientRecord{}, err
	}

	if !found {
		return clientRecord{}, ErrClientMissing
	}

	plain, err := s.sealer.Open(ctx, sealed)
	if err != nil {
		return clientRecord{}, fmt.Errorf("open client: %w", err)
	}

	var client clientRecord
	if err := json.Unmarshal(plain, &client); err != nil {
		return clientRecord{}, fmt.Errorf("decode client: %w", err)
	}

	return client, nil
}

func (s *Service) storeClient(ctx context.Context, client clientRecord) error {
	//nolint:gosec // G117: the envelope is sealed before it is stored and never logged
	stored, err := json.Marshal(client)
	if err != nil {
		return fmt.Errorf("encode client: %w", err)
	}

	sealed, err := s.sealer.Seal(ctx, stored)
	if err != nil {
		return fmt.Errorf("seal client: %w", err)
	}

	if err := s.settings.SetSetting(ctx, constant.SettingGoogleClient, sealed); err != nil {
		return fmt.Errorf("store client: %w", err)
	}

	return nil
}

func (s *Service) loadSignIn(ctx context.Context) (signInRecord, error) {
	sealed, found, err := s.settings.Setting(ctx, constant.SettingGoogleSignIn)
	if err != nil || !found {
		return signInRecord{}, err
	}

	plain, err := s.sealer.Open(ctx, sealed)
	if err != nil {
		return signInRecord{}, fmt.Errorf("open google sign-in: %w", err)
	}

	var record signInRecord
	if err := json.Unmarshal(plain, &record); err != nil {
		return signInRecord{}, fmt.Errorf("decode google sign-in: %w", err)
	}

	return record, nil
}

func (s *Service) signState(purpose string, now time.Time) (string, error) {
	buf := make([]byte, signInNonceSize)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("oauth state nonce: %w", err)
	}

	nonce := hex.EncodeToString(buf)
	stamp := strconv.FormatInt(now.Unix(), 10)
	mac := s.sealer.Digest("google-oauth-state:" + purpose + ":" + stamp + ":" + nonce)

	return purpose + "." + stamp + "." + nonce + "." + mac, nil
}

func (s *Service) validState(purpose, state, cookie string, now time.Time) bool {
	if subtle.ConstantTimeCompare([]byte(state), []byte(cookie)) != 1 {
		return false
	}

	parts := strings.Split(state, ".")
	if len(parts) != 4 || parts[0] != purpose {
		return false
	}

	want := s.sealer.Digest("google-oauth-state:" + parts[0] + ":" + parts[1] + ":" + parts[2])
	if subtle.ConstantTimeCompare([]byte(parts[3]), []byte(want)) != 1 {
		return false
	}

	stamp, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil {
		return false
	}

	issued := time.Unix(stamp, 0).UTC()

	return now.Sub(issued) <= stateTTL && now.Sub(issued) >= -stateTTL
}
