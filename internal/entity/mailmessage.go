package entity

import "time"

// MailMessage is the reference a mailbox poll leaves behind: what the mail said, which capture
// it became, and how to ask the provider for it again. The body is kept as capped plaintext so
// one search can reach it; a capture's own copy stays sealed in capture_payloads.raw_text.
type MailMessage struct {
	ID               int64
	Ref              string
	Source           string
	MessageRef       string
	ThreadRef        string
	MessageIDHeader  string
	ProviderRevision string
	Subject          string
	FromAddress      string
	FromName         string
	Snippet          string
	BodyText         string
	WatchKind        string
	WatchPattern     string
	ReceivedAt       time.Time
	ObservedAt       time.Time
	CaptureRef       string
	Status           string
	SkipReason       string
	Attempts         int
	LastError        string
	LastSyncedAt     time.Time
	SupersededBy     string
	ContentPurgedAt  *time.Time
}

type MailMessageFilter struct {
	Source string
	Status string
	Search string
	From   string
	Watch  string
	Since  time.Time
	Cursor string
	Limit  int
}
