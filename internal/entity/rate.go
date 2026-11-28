package entity

import "time"

type Rate struct {
	Ref       string
	Base      string
	Quote     string
	OnDate    time.Time
	Rate      string
	Source    string
	FetchedAt time.Time
}

// RateSheet is one day's stored sheet: every pair the source published that day, plus the
// days it has a sheet for, so a screen can offer them instead of making a reader guess.
type RateSheet struct {
	OnDate time.Time
	Rates  []Rate
	Days   []time.Time
}
