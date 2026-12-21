package ratelimit_test

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/ratelimit"
)

type fakeClock struct{ at time.Time }

func (c *fakeClock) Now() time.Time { return c.at }

func TestLimiterBlocksPerKeyAndExpires(t *testing.T) {
	clock := &fakeClock{at: time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)}
	limiter := ratelimit.New(ratelimit.Config{
		Window: time.Minute, MaxPerKey: 2, MaxGlobal: 10, MaxInFlight: 2, MaxKeys: 8,
	}, clock.Now)

	for attempt := range 2 {
		finish, _, ok := limiter.Begin("1.2.3.4")
		if !ok {
			t.Fatalf("attempt %d blocked unexpectedly", attempt)
		}

		finish(true)
	}

	_, retry, ok := limiter.Begin("1.2.3.4")
	if ok {
		t.Fatal("third failure for the same key should be blocked")
	}

	if retry != time.Minute {
		t.Fatalf("retryAfter = %v, want 1m", retry)
	}

	if finish, _, allowed := limiter.Begin("5.6.7.8"); !allowed {
		t.Fatal("another key should still be allowed")
	} else {
		finish(false)
	}

	clock.at = clock.at.Add(time.Minute + time.Second)
	if finish, _, allowed := limiter.Begin("1.2.3.4"); !allowed {
		t.Fatal("the same key should be allowed after the window expires")
	} else {
		finish(false)
	}
}

func TestLimiterGlobalCeilingAndExpires(t *testing.T) {
	clock := &fakeClock{at: time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)}
	limiter := ratelimit.New(ratelimit.Config{
		Window: time.Minute, MaxPerKey: 5, MaxGlobal: 2, MaxInFlight: 2, MaxKeys: 8,
	}, clock.Now)

	for _, key := range []string{"one", "two"} {
		finish, _, ok := limiter.Begin(key)
		if !ok {
			t.Fatalf("attempt for %s blocked unexpectedly", key)
		}

		finish(true)
	}

	_, retry, ok := limiter.Begin("three")
	if ok {
		t.Fatal("global ceiling should block a third key")
	}

	if retry != time.Minute {
		t.Fatalf("retryAfter = %v, want 1m", retry)
	}

	clock.at = clock.at.Add(time.Minute + time.Second)
	if finish, _, ok := limiter.Begin("three"); !ok {
		t.Fatal("global ceiling should clear after the window")
	} else {
		finish(false)
	}
}

func TestLimiterSuccessResetsTheKey(t *testing.T) {
	clock := &fakeClock{at: time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)}
	limiter := ratelimit.New(ratelimit.Config{
		Window: time.Minute, MaxPerKey: 2, MaxGlobal: 5, MaxInFlight: 2, MaxKeys: 8,
	}, clock.Now)

	finish, _, ok := limiter.Begin("owner")
	if !ok {
		t.Fatal("first attempt should start")
	}

	finish(true)

	finish, _, ok = limiter.Begin("owner")
	if !ok {
		t.Fatal("second attempt should start")
	}

	finish(false)

	finish, _, ok = limiter.Begin("owner")
	if !ok {
		t.Fatal("third attempt should start")
	}

	finish(true)

	if finish, _, ok := limiter.Begin("owner"); !ok {
		t.Fatal("a success should have cleared the earlier failure")
	} else {
		finish(false)
	}
}

func TestLimiterSuccessDoesNotResetOtherFailures(t *testing.T) {
	clock := &fakeClock{at: time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)}
	limiter := ratelimit.New(ratelimit.Config{
		Window: time.Minute, MaxPerKey: 2, MaxGlobal: 3, MaxInFlight: 2, MaxKeys: 8,
	}, clock.Now)

	fail := func(key string) {
		t.Helper()

		finish, _, ok := limiter.Begin(key)
		if !ok {
			t.Fatalf("attempt for %s blocked unexpectedly", key)
		}

		finish(true)
	}

	fail("one")

	finish, _, ok := limiter.Begin("one")
	if !ok {
		t.Fatal("the first key should still have one attempt left")
	}

	finish(false)

	fail("one")
	fail("two")

	if finish, _, ok := limiter.Begin("three"); ok {
		finish(false)

		t.Fatal("a success on one key must not clear the global failure window")
	}
}

func TestLimiterCapsInFlightAttempts(t *testing.T) {
	clock := &fakeClock{at: time.Date(2026, 2, 1, 12, 0, 0, 0, time.UTC)}
	limiter := ratelimit.New(ratelimit.Config{
		Window: time.Minute, MaxPerKey: 5, MaxGlobal: 5, MaxInFlight: 1, MaxKeys: 8,
	}, clock.Now)

	finish, _, ok := limiter.Begin("first")
	if !ok {
		t.Fatal("first attempt should start")
	}

	_, retry, ok := limiter.Begin("second")
	if ok {
		t.Fatal("second concurrent attempt should be refused")
	}

	if retry != time.Second {
		t.Fatalf("retryAfter = %v, want 1s", retry)
	}

	finish(false)

	if next, _, ok := limiter.Begin("third"); !ok {
		t.Fatal("third attempt should start after the first finishes")
	} else {
		next(false)
	}
}
