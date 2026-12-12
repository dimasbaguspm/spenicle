// Package gmail is the driven adapter for the Gmail API: it owns the endpoints, the
// watchlist query, the pagination and the base64 raw payload, and answers in the intake
// module's vocabulary.
package gmail

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"net/mail"
	"net/url"
	"strconv"
	"strings"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/module/intake"
)

const (
	DefaultEndpoint = "https://gmail.googleapis.com/gmail/v1"

	maxBodyBytes   = 36 << 20 // Gmail's own 25 MB ceiling, plus the third base64 adds
	requestLimit   = 500
	clientTimeout  = 30 * time.Second
	maxDetailBytes = 512
	dateLayout     = "2006/01/02"
)

//go:generate go run go.uber.org/mock/mockgen -source=gmail.go -destination=mocks/gmail.go -package=mocks

type TokenSource interface {
	Token(ctx context.Context) (string, error)
}

type Client struct {
	http   *http.Client
	base   string
	tokens TokenSource
}

func New(httpClient *http.Client, base string, tokens TokenSource) *Client {
	if httpClient == nil {
		httpClient = &http.Client{Timeout: clientTimeout}
	}

	if strings.TrimSpace(base) == "" {
		base = DefaultEndpoint
	}

	return &Client{http: httpClient, base: strings.TrimRight(base, "/"), tokens: tokens}
}

var _ intake.Mailbox = (*Client)(nil)

func (c *Client) Source() string { return constant.MailSourceGmail }

// List asks the provider for the handles that match the watchlist, newest first. It reads
// no message: the caller diffs the handles against what it stored and reads the rest.
func (c *Client) List(
	ctx context.Context,
	since time.Time,
	limit int,
	watches []intake.Watch,
) ([]string, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Gmail.List")
	defer endSpan()

	query := url.Values{
		"q":          {searchQuery(since, watches)},
		"maxResults": {strconv.Itoa(clamp(limit))},
	}

	var listed struct {
		Messages []struct {
			ID string `json:"id"`
		} `json:"messages"`
	}

	if err := c.get(ctx, "/users/me/messages", query, &listed); err != nil {
		return nil, err
	}

	refs := make([]string, 0, len(listed.Messages))

	for _, message := range listed.Messages {
		refs = append(refs, message.ID)
	}

	return refs, nil
}

func (c *Client) Fetch(ctx context.Context, messageRef string) (intake.Mail, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Gmail.Fetch")
	defer endSpan()

	//nolint:tagliatelle // the field names are the provider's wire contract
	var message struct {
		ID           string `json:"id"`
		ThreadID     string `json:"threadId"`
		HistoryID    string `json:"historyId"`
		InternalDate string `json:"internalDate"`
		Raw          string `json:"raw"`
	}

	query := url.Values{"format": {"raw"}}

	err := c.get(ctx, "/users/me/messages/"+url.PathEscape(messageRef), query, &message)
	if errors.Is(err, errNotFound) {
		return intake.Mail{}, intake.ErrGone
	}

	if err != nil {
		return intake.Mail{}, err
	}

	raw, err := decodeRaw(message.Raw)
	if err != nil {
		return intake.Mail{}, err
	}

	fetched := intake.Mail{
		Ref:        message.ID,
		ThreadRef:  message.ThreadID,
		Revision:   message.HistoryID,
		ReceivedAt: receivedAt(message.InternalDate),
		Raw:        raw,
	}

	if headers, headerErr := readHeader(raw); headerErr == nil {
		fetched.MessageID = strings.TrimSpace(headers.Get("Message-Id"))
		fetched.Subject = decodeHeader(headers.Get("Subject"))
		fetched.From = strings.ToLower(strings.TrimSpace(headers.Get("From")))
	}

	return fetched, nil
}

func (c *Client) get(ctx context.Context, path string, query url.Values, target any) error {
	token, err := c.tokens.Token(ctx)
	if err != nil {
		return err
	}

	request, err := http.NewRequestWithContext(ctx, http.MethodGet,
		c.base+path+"?"+query.Encode(), http.NoBody)
	if err != nil {
		return fmt.Errorf("gmail request: %w", err)
	}

	request.Header.Set("Authorization", "Bearer "+token)
	request.Header.Set("Accept", "application/json")

	response, err := c.http.Do(request)
	if err != nil {
		return fmt.Errorf("gmail call: %w", err)
	}

	defer func() { _ = response.Body.Close() }()

	if response.StatusCode == http.StatusNotFound {
		return errNotFound
	}

	if response.StatusCode >= http.StatusMultipleChoices {
		detail, _ := io.ReadAll(io.LimitReader(response.Body, maxDetailBytes))

		return fmt.Errorf("gmail answered %d: %s", response.StatusCode,
			strings.TrimSpace(string(detail)))
	}

	if err := json.NewDecoder(io.LimitReader(response.Body, maxBodyBytes)).Decode(target); err != nil {
		return fmt.Errorf("gmail answer: %w", err)
	}

	return nil
}

var errNotFound = errors.New("gmail message not found")

// decodeRaw reads the message bytes the provider hands back. The field is documented as
// base64url without padding, but that is not the only dialect seen in the wild: some messages
// arrive padded, some with the standard alphabet. Losing a receipt over punctuation is not a
// trade worth making, so the padding is dropped and the alphabet folded before one decode.
func decodeRaw(encoded string) ([]byte, error) {
	trimmed := strings.TrimSpace(encoded)
	if trimmed == "" {
		return nil, nil
	}

	normalized := strings.TrimRight(
		strings.NewReplacer("-", "+", "_", "/").Replace(trimmed), "=")

	raw, err := base64.RawStdEncoding.DecodeString(normalized)
	if err != nil {
		return nil, fmt.Errorf("decode raw message: %w", err)
	}

	return raw, nil
}

// searchQuery is the watchlist in the provider's own language, plus the floor that keeps a
// paused instance from re-reading its whole history. The provider reads `after:` as a date,
// so the window is a day old at least and the caller's handle diff is what makes it exact.
func searchQuery(since time.Time, watches []intake.Watch) string {
	parts := []string{"after:" + since.Format(dateLayout)}
	terms := make([]string, 0, len(watches))

	for _, watch := range watches {
		switch watch.Kind {
		case constant.MailWatchSender:
			terms = append(terms, "from:"+senderTerm(watch.Pattern))
		case constant.MailWatchSubject:
			terms = append(terms, `subject:("`+quoteSubject(watch.Pattern)+`")`)
		}
	}

	if len(terms) > 0 {
		parts = append(parts, "("+strings.Join(terms, " OR ")+")")
	}

	return strings.Join(parts, " ")
}

// senderTerm drops the at-sign a domain watch carries: the provider matches a whole domain
// by its bare name, and an exact address keeps its at-sign.
func senderTerm(pattern string) string {
	return strings.TrimPrefix(strings.TrimSpace(pattern), "@")
}

func quoteSubject(pattern string) string {
	return strings.ReplaceAll(strings.TrimSpace(pattern), `"`, "")
}

func readHeader(raw []byte) (mail.Header, error) {
	parsed, err := mail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		return mail.Header{}, fmt.Errorf("parse mime headers: %w", err)
	}

	return parsed.Header, nil
}

func clamp(limit int) int {
	if limit <= 0 || limit > requestLimit {
		return requestLimit
	}

	return limit
}

func receivedAt(internalDate string) time.Time {
	millis, err := strconv.ParseInt(strings.TrimSpace(internalDate), 10, 64)
	if err != nil {
		return time.Now().UTC()
	}

	return time.UnixMilli(millis).UTC()
}

func decodeHeader(raw string) string {
	decoded, err := new(mime.WordDecoder).DecodeHeader(raw)
	if err != nil {
		return strings.TrimSpace(raw)
	}

	return strings.TrimSpace(decoded)
}
