package handlers

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"syscall"
	"time"

	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

const (
	iconFetchTimeout      = 10 * time.Second
	iconFetchDialTimeout  = 5 * time.Second
	iconFetchMaxRedirects = 3
	iconFetchMaxURLLength = 2048
)

var (
	errIconURLInvalid = errors.New("icon url must be a full http or https URL")
	errIconFetch      = errors.New("could not fetch icon from that URL")
	errIconTooLarge   = errors.New("icon is larger than the instance limit")
	errIconMissing    = errors.New("icon needs a file part or url field")
	errIconEmpty      = errors.New("icon file is empty")

	iconBlockedPrefixes = []netip.Prefix{
		netip.MustParsePrefix("100.64.0.0/10"),
		netip.MustParsePrefix("192.0.0.0/24"),
		netip.MustParsePrefix("198.18.0.0/15"),
		netip.MustParsePrefix("240.0.0.0/4"),
	}
	iconHTTPClient = newIconHTTPClient()
)

func newIconHTTPClient() *http.Client {
	dialer := &net.Dialer{
		Timeout: iconFetchDialTimeout,
		Control: denyNonPublicIconDial,
	}

	var transport *http.Transport
	if base, ok := http.DefaultTransport.(*http.Transport); ok {
		transport = base.Clone()
	} else {
		transport = &http.Transport{}
	}

	transport.Proxy = nil
	transport.DialContext = dialer.DialContext

	return &http.Client{
		Timeout:       iconFetchTimeout,
		Transport:     otelhttp.NewTransport(transport),
		CheckRedirect: checkIconRedirect,
	}
}

func checkIconRedirect(request *http.Request, via []*http.Request) error {
	if len(via) > iconFetchMaxRedirects {
		return errors.New("icon url redirected too many times")
	}

	_, err := validateIconURL(request.URL.String())

	return err
}

func validateIconURL(raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || len(trimmed) > iconFetchMaxURLLength {
		return "", errIconURLInvalid
	}

	parsed, err := url.ParseRequestURI(trimmed)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") ||
		parsed.Host == "" || parsed.User != nil {
		return "", errIconURLInvalid
	}

	return trimmed, nil
}

func denyNonPublicIconDial(_, address string, _ syscall.RawConn) error {
	host, _, err := net.SplitHostPort(address)
	if err != nil {
		return errors.New("icon url resolved to an invalid address")
	}

	addr, err := netip.ParseAddr(host)
	if err != nil {
		return errors.New("icon url resolved to an invalid address")
	}

	if !publicIconAddr(addr) {
		return errors.New("icon url resolves to a non-public address")
	}

	return nil
}

func publicIconAddr(addr netip.Addr) bool {
	addr = addr.Unmap()
	if !addr.IsGlobalUnicast() || addr.IsPrivate() || addr.IsLoopback() ||
		addr.IsLinkLocalUnicast() || addr.IsLinkLocalMulticast() ||
		addr.IsMulticast() || addr.IsUnspecified() {
		return false
	}

	for _, prefix := range iconBlockedPrefixes {
		if prefix.Contains(addr) {
			return false
		}
	}

	return true
}

func fetchIconBytes(
	ctx context.Context,
	client *http.Client,
	rawURL string,
	limit int64,
) ([]byte, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Handler.Icons.Fetch")
	defer endSpan()

	validated, err := validateIconURL(rawURL)
	if err != nil {
		return nil, err
	}

	request, err := http.NewRequestWithContext( //nolint:gosec // validated public URL with dial-time IP checks
		ctx,
		http.MethodGet,
		validated,
		http.NoBody,
	)
	if err != nil {
		return nil, errIconURLInvalid
	}

	response, err := client.Do(request) //nolint:gosec // validated public URL with dial-time IP checks
	if err != nil {
		return nil, fmt.Errorf("%w: %w", errIconFetch, err)
	}

	defer func() { _ = response.Body.Close() }()

	if response.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%w: server answered %s", errIconFetch, response.Status)
	}

	data, err := io.ReadAll(io.LimitReader(response.Body, limit+1))
	if err != nil {
		return nil, fmt.Errorf("%w: %w", errIconFetch, err)
	}

	if len(data) == 0 {
		return nil, fmt.Errorf("%w: response is empty", errIconFetch)
	}

	if int64(len(data)) > limit {
		return nil, errIconTooLarge
	}

	return data, nil
}
