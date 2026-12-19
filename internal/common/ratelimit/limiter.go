// Package ratelimit bounds expensive password checks without external infrastructure.
// It keeps a sliding failure window per key plus a global ceiling, and caps concurrent
// attempts so a burst cannot turn PBKDF2 into a CPU denial of service.
package ratelimit

import (
	"sync"
	"time"
)

const inFlightRetry = time.Second

type Config struct {
	Window      time.Duration
	MaxPerKey   int
	MaxGlobal   int
	MaxInFlight int
	MaxKeys     int
}

type Limiter struct {
	mu       sync.Mutex
	cfg      Config
	now      func() time.Time
	global   []time.Time
	failures map[string][]time.Time
	inFlight int
}

func New(cfg Config, now func() time.Time) *Limiter {
	if now == nil {
		now = time.Now
	}

	return &Limiter{
		cfg:      cfg,
		now:      now,
		failures: make(map[string][]time.Time),
	}
}

// Begin reserves one attempt for the supplied keys. The returned finish function
// must be called once; failed records a failure for every key and the global window.
// When the caller is over budget, retryAfter says how long until the oldest failure
// leaves the window.
func (l *Limiter) Begin(keys ...string) (func(bool), time.Duration, bool) {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := l.now()
	l.pruneLocked(now)

	if retry, blocked := l.blockedLocked(now, keys); blocked {
		return nil, retry, false
	}

	if l.cfg.MaxInFlight > 0 && l.inFlight >= l.cfg.MaxInFlight {
		return nil, inFlightRetry, false
	}

	l.inFlight++

	var once sync.Once

	finish := func(failed bool) {
		once.Do(func() {
			l.mu.Lock()
			defer l.mu.Unlock()

			l.inFlight--

			at := l.now()
			l.pruneLocked(at)

			if !failed {
				l.resetLocked(keys)

				return
			}

			l.global = append(l.global, at)

			for _, key := range keys {
				if key == "" {
					continue
				}

				if _, exists := l.failures[key]; !exists && l.cfg.MaxKeys > 0 &&
					len(l.failures) >= l.cfg.MaxKeys {
					continue
				}

				l.failures[key] = append(l.failures[key], at)
			}
		})
	}

	return finish, 0, true
}

func (l *Limiter) blockedLocked(now time.Time, keys []string) (time.Duration, bool) {
	if retry, blocked := l.windowRetry(l.global, l.cfg.MaxGlobal, now); blocked {
		return retry, true
	}

	for _, key := range keys {
		if key == "" {
			continue
		}

		if retry, blocked := l.windowRetry(l.failures[key], l.cfg.MaxPerKey, now); blocked {
			return retry, true
		}
	}

	return 0, false
}

func (l *Limiter) windowRetry(entries []time.Time, limit int, now time.Time) (time.Duration, bool) {
	if limit <= 0 || len(entries) < limit {
		return 0, false
	}

	oldest := entries[len(entries)-limit]

	retry := oldest.Add(l.cfg.Window).Sub(now)
	if retry < 0 {
		retry = 0
	}

	return retry, true
}

func (l *Limiter) pruneLocked(now time.Time) {
	cutoff := now.Add(-l.cfg.Window)

	l.global = prune(l.global, cutoff)
	for key, entries := range l.failures {
		kept := prune(entries, cutoff)
		if len(kept) == 0 {
			delete(l.failures, key)

			continue
		}

		l.failures[key] = kept
	}
}

func prune(entries []time.Time, cutoff time.Time) []time.Time {
	kept := entries[:0]
	for _, entry := range entries {
		if entry.After(cutoff) {
			kept = append(kept, entry)
		}
	}

	return kept
}

func (l *Limiter) resetLocked(keys []string) {
	l.global = nil
	for _, key := range keys {
		delete(l.failures, key)
	}
}
