package entity

import "time"

type Payee struct {
	ID                 int64
	Ref                string
	Name               string
	DefaultAccountRef  string
	DefaultCategoryRef string
	Metadata           string
	ArchivedAt         *time.Time
	CreatedAt          time.Time
	// where the payee is, written by the person standing in it: microdegrees, both or neither
	LatE6 *int64
	LngE6 *int64
}

// Placed reports whether the payee carries a point at all. Half a point is not a point: the pair is
// written together and cleared together, so a reader asks one question.
func (p Payee) Placed() bool {
	return p.LatE6 != nil && p.LngE6 != nil
}
