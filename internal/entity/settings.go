package entity

import (
	"errors"
	"fmt"
	"strings"
	"time"
)

const (
	DefaultTimezone             = "UTC"
	DefaultSnapToJSONEndpoint   = "https://api.snaptojson.com/partner/v1/snaps"
	maxSnapToJSONAPIKeyLength   = 1024
	maxSnapToJSONSchemaIDLength = 64
)

var (
	ErrPasswordMismatch   = errors.New("password does not match")
	ErrBaseCurrencyLocked = errors.New("base currency is locked once setup is complete")
	ErrWeakPassword       = errors.New("password must be at least 8 characters and mix " +
		"upper case, lower case, a digit and a symbol")
	ErrSetupConflict    = errors.New("setup changed while it was being saved")
	ErrTimezoneSetOnce  = errors.New("timezone is set once")
	ErrTimezoneRequired = errors.New("timezone is required")
	ErrNameRequired     = errors.New("a name is 1 to 80 characters")
	ErrNameTooLong      = errors.New("a name is at most 80 characters")
	ErrSnapToJSONKey    = errors.New("a SnapToJSON API key must be 1 to 1024 characters")
	ErrSnapToJSONSchema = errors.New("a SnapToJSON schema_id must be 1 to 64 characters")
)

type SnapToJSON struct {
	APIKey   string `json:"api_key"`
	SchemaID string `json:"schema_id,omitempty"`
}

func DefaultSnapToJSON() SnapToJSON {
	return SnapToJSON{}
}

func (s SnapToJSON) Normalize() SnapToJSON {
	return SnapToJSON{
		APIKey:   strings.TrimSpace(s.APIKey),
		SchemaID: strings.TrimSpace(s.SchemaID),
	}
}

func (s SnapToJSON) Enabled() bool {
	return strings.TrimSpace(s.APIKey) != "" && strings.TrimSpace(s.SchemaID) != ""
}

func (s SnapToJSON) Validate() error {
	if len(strings.TrimSpace(s.APIKey)) > maxSnapToJSONAPIKeyLength {
		return ErrSnapToJSONKey
	}

	if len(strings.TrimSpace(s.SchemaID)) > maxSnapToJSONSchemaIDLength {
		return ErrSnapToJSONSchema
	}

	return nil
}

type Settings struct {
	BaseCurrency string `json:"base_currency"`
	Timezone     string `json:"timezone"`
}

func DefaultSettings() Settings {
	return Settings{BaseCurrency: "IDR", Timezone: DefaultTimezone}
}

func (s Settings) Validate() error {
	trimmed := strings.ToUpper(strings.TrimSpace(s.BaseCurrency))
	if _, err := CurrencyByCode(trimmed); err != nil {
		return err
	}

	if strings.TrimSpace(s.Timezone) == "" {
		return ErrTimezoneRequired
	}

	if _, err := time.LoadLocation(s.Timezone); err != nil {
		return fmt.Errorf("timezone %q: %w", s.Timezone, err)
	}

	return nil
}
