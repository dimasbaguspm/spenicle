package entity

import "time"

type PushSubscription struct {
	ID            int64
	Ref           string
	SessionRef    string
	EndpointHash  string
	Secrets       string
	CreatedAt     time.Time
	LastSuccessAt *time.Time
	RevokedAt     *time.Time
}

type NotificationPreference struct {
	ID        int64
	Ref       string
	Kind      string
	Enabled   bool
	UpdatedAt time.Time
}

type NotificationDelivery struct {
	ID              int64
	Ref             string
	SubscriptionRef string
	Kind            string
	DedupeKey       string
	Payload         string
	Status          string
	Attempts        int
	AvailableAt     time.Time
	ExpiresAt       time.Time
	ClaimedAt       *time.Time
	LastError       string
	CreatedAt       time.Time
	FinishedAt      *time.Time
}

type NotificationAction struct {
	Action string `json:"action" validate:"required,min=1,max=32,alphanum"`
	Title  string `json:"title"  validate:"required,min=1,max=30"`
	URL    string `json:"url"    validate:"required,startswith=/,max=500"`
}

type NotificationMessage struct {
	Kind    string               `json:"kind,omitempty"    validate:"omitempty,max=40"`
	Title   string               `json:"title"             validate:"required,max=120"`
	Body    string               `json:"body,omitempty"    validate:"max=500"`
	URL     string               `json:"url,omitempty"     validate:"omitempty,startswith=/,max=500"`
	Tag     string               `json:"tag,omitempty"     validate:"max=64"`
	Actions []NotificationAction `json:"actions,omitempty" validate:"omitempty,max=2,dive"`
}
