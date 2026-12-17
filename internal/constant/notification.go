package constant

import "time"

const (
	NotificationKindTest         = "test"
	NotificationKindCaptureReady = "capture_ready"
	NotificationKindEntryPosted  = "entry_posted"
)

const (
	NotificationStatusQueued  = "queued"
	NotificationStatusSending = "sending"
	NotificationStatusSent    = "sent"
	NotificationStatusFailed  = "failed"
	NotificationStatusExpired = "expired"
)

const NotificationDefaultExpiry = 24 * time.Hour
