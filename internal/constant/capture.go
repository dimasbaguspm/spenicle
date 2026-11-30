package constant

import "time"

const (
	CaptureKindShare     = "share"
	CaptureKindImage     = "image"
	CaptureKindEmail     = "email"
	CaptureKindStatement = "statement"
	CaptureKindRecurring = "recurring"
	CaptureKindManual    = "manual"
)

const (
	CaptureStatusExtracting = "extracting"
	CaptureStatusPending    = "pending"
	CaptureStatusDuplicate  = "duplicate"
	CaptureStatusApproved   = "approved"
	CaptureStatusRejected   = "rejected"
	CaptureStatusFailed     = "failed"
)

// ExtractionClaimStale is how long one process may hold a capture before another may
// submit it again: a request that died between the claim and the rail must not park a
// capture forever.
const ExtractionClaimStale = 10 * time.Minute
