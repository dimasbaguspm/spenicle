package uat

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
)

func responseStatusIs(ctx context.Context, want int) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	if w.status != want {
		return ctx, fmt.Errorf("status is %d, want %d (body: %s)", w.status, want, string(w.body))
	}

	return ctx, nil
}

// theFirstSessionRefIsRemembered takes the cursor from the page that was just read, so a
// paging scenario never has to guess which device the previous POST happened to name.
func theFirstSessionRefIsRemembered(ctx context.Context) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	var page struct {
		Sessions []struct {
			Ref string `json:"ref"`
		} `json:"sessions"`
	}

	if unmarshalErr := json.Unmarshal(w.body, &page); unmarshalErr != nil {
		return ctx, fmt.Errorf("the session page is not JSON (%q): %w",
			preview(string(w.body)), unmarshalErr)
	}

	if len(page.Sessions) == 0 {
		return ctx, errors.New("the session page is empty")
	}

	w.lastRef = page.Sessions[0].Ref

	return ctx, nil
}

func responseHeaderIs(ctx context.Context, name, want string) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	if expanded, expandErr := w.expand(want); expandErr == nil {
		want = expanded
	}

	got := w.header.Get(name)
	if got != want {
		return ctx, fmt.Errorf("header %s is %q, want %q", name, got, want)
	}

	return ctx, nil
}

func responseHeaderContains(ctx context.Context, name, want string) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	got := w.header.Get(name)
	if !strings.Contains(got, want) {
		return ctx, fmt.Errorf("header %s is %q, want it to contain %q", name, got, want)
	}

	return ctx, nil
}

func responseBodyHashesTo(ctx context.Context, want string) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	sum := sha256.Sum256(w.body)
	got := hex.EncodeToString(sum[:])

	if got != strings.ToLower(strings.TrimSpace(want)) {
		return ctx, fmt.Errorf("the body hashes to %s, want %s (body %s)",
			got, want, preview(string(w.body)))
	}

	return ctx, nil
}

func responseBodyContains(ctx context.Context, want string) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	if expanded, expandErr := w.expand(want); expandErr == nil {
		want = expanded
	}

	if !strings.Contains(string(w.body), want) {
		return ctx, fmt.Errorf("the body does not contain %q (body %s)",
			want, preview(string(w.body)))
	}

	return ctx, nil
}

func theLastRefIsRemembered(ctx context.Context, name string) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	if w.lastRef == "" {
		return ctx, errors.New("no ref to remember: send a POST first")
	}

	w.refs[name] = w.lastRef

	return ctx, nil
}

func theResponseRefIsRemembered(ctx context.Context, name string) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	ref := refOf(w.body)
	if ref == "" {
		return ctx, errors.New("the response carries no ref")
	}

	w.refs[name] = ref

	return ctx, nil
}

// theFirstMailRefIsRemembered picks the newest row out of a mail listing, so a scenario can
// address the detail route without a POST that answers a single ref.
func theFirstMailRefIsRemembered(ctx context.Context, name string) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	var page struct {
		Messages []struct {
			Ref string `json:"ref"`
		} `json:"messages"`
	}

	if err := json.Unmarshal(w.body, &page); err != nil {
		return ctx, fmt.Errorf("read the mail listing: %w", err)
	}

	if len(page.Messages) == 0 {
		return ctx, errors.New("the listing has no mail to remember")
	}

	w.lastRef = page.Messages[0].Ref
	w.refs[name] = w.lastRef

	return ctx, nil
}

func theLastRefIsStill(ctx context.Context, name string) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	ref, ok := w.refs[name]
	if !ok {
		return ctx, fmt.Errorf(`unknown ref %q: add "the last ref is remembered as ..."`, name)
	}

	if w.lastRef != ref {
		return ctx, fmt.Errorf("the last ref is %s, want the remembered %s", w.lastRef, ref)
	}

	return ctx, nil
}

func responseCarriesRequestID(ctx context.Context) (context.Context, error) {
	w, err := worldFrom(ctx)
	if err != nil {
		return ctx, err
	}

	traceID := w.header.Get("X-Request-Id")
	if traceID == "" {
		return ctx, errors.New("no X-Request-Id header on the response")
	}

	if !regexp.MustCompile(`^[0-9a-f]{32}$`).MatchString(traceID) {
		return ctx, fmt.Errorf("X-Request-Id = %q, want a 32-hex trace id", traceID)
	}

	if traceID == "00000000000000000000000000000000" {
		return ctx, errors.New("X-Request-Id is the zero trace id")
	}

	return ctx, nil
}
