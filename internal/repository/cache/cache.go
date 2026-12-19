// Package cache is the one in-process TTL cache. It holds nothing the write
// path cannot invalidate: a value lives for a single TTL, a miss loads once and
// every caller waiting on that key shares that load, and the code that writes
// the table calls Delete or Clear in the same breath. The map is bounded: a new
// key sweeps expired entries and evicts the soonest-expiring one when full.
// It is process-local on purpose — the http and worker processes share the file,
// not this map.
package cache

import (
	"context"
	"fmt"
	"sync"
	"time"
)

const defaultLimit = 1024

type entry[V any] struct {
	value   V
	expires time.Time
}

type flight[V any] struct {
	done  chan struct{}
	value V
	err   error
}

type Cache[K comparable, V any] struct {
	mu      sync.Mutex
	ttl     time.Duration
	limit   int
	now     func() time.Time
	entries map[K]entry[V]
	flights map[K]*flight[V]
}

func New[K comparable, V any](ttl time.Duration, limit int, now func() time.Time) *Cache[K, V] {
	if now == nil {
		now = time.Now
	}

	if limit <= 0 {
		limit = defaultLimit
	}

	return &Cache[K, V]{
		ttl:     ttl,
		limit:   limit,
		now:     now,
		entries: make(map[K]entry[V]),
		flights: make(map[K]*flight[V]),
	}
}

//nolint:ireturn,nolintlint // V is the caller's own concrete type; ireturn cannot see through a type param
func (c *Cache[K, V]) Get(key K) (V, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()

	stored, found := c.entries[key]
	if !found {
		var empty V

		return empty, false
	}

	if !c.now().Before(stored.expires) {
		delete(c.entries, key)

		var empty V

		return empty, false
	}

	return stored.value, true
}

func (c *Cache[K, V]) Set(key K, value V) {
	c.mu.Lock()
	defer c.mu.Unlock()

	c.setLocked(key, value)
}

func (c *Cache[K, V]) setLocked(key K, value V) {
	now := c.now()

	if _, found := c.entries[key]; !found && len(c.entries) >= c.limit {
		c.evictLocked(now)
	}

	c.entries[key] = entry[V]{value: value, expires: now.Add(c.ttl)}
}

func (c *Cache[K, V]) evictLocked(now time.Time) {
	for key, stored := range c.entries {
		if !now.Before(stored.expires) {
			delete(c.entries, key)
		}
	}

	if len(c.entries) < c.limit {
		return
	}

	var (
		oldestKey     K
		oldestExpires time.Time
		first         = true
	)

	for key, stored := range c.entries {
		if first || stored.expires.Before(oldestExpires) {
			oldestKey = key
			oldestExpires = stored.expires
			first = false
		}
	}

	if !first {
		delete(c.entries, oldestKey)
	}
}

func (c *Cache[K, V]) Delete(key K) {
	c.mu.Lock()
	defer c.mu.Unlock()

	delete(c.entries, key)
}

func (c *Cache[K, V]) Clear() {
	c.mu.Lock()
	defer c.mu.Unlock()

	c.entries = make(map[K]entry[V])
}

//nolint:ireturn,nolintlint // V is the caller's own concrete type; ireturn cannot see through a type param
func (c *Cache[K, V]) Load(
	ctx context.Context,
	key K,
	load func(context.Context) (V, error),
) (V, error) {
	if value, found := c.Get(key); found {
		return value, nil
	}

	c.mu.Lock()

	if pending, flying := c.flights[key]; flying {
		c.mu.Unlock()

		select {
		case <-pending.done:
			return pending.value, pending.err
		case <-ctx.Done():
			var empty V

			return empty, fmt.Errorf("wait for cache load: %w", ctx.Err())
		}
	}

	pending := &flight[V]{done: make(chan struct{})}
	c.flights[key] = pending
	c.mu.Unlock()

	value, err := load(ctx)

	c.mu.Lock()
	delete(c.flights, key)

	if err == nil {
		c.setLocked(key, value)
	}

	pending.value, pending.err = value, err
	c.mu.Unlock()

	close(pending.done)

	return value, err
}
