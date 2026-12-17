// Package push speaks the Web Push protocol: VAPID application-server
// authentication (RFC 8292), aes128gcm payload encryption (RFC 8291) and
// subscription validation. It owns no database and no business rule.
package push

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
)

const (
	vapidTTL       = 12 * time.Hour
	vapidSubject   = "https://github.com/dimasbaguspm/spenicle"
	maxPayload     = 3800
	recordSize     = 4096
	endpointMaxLen = 2048
	publicKeyLen   = 65
	authSecretLen  = 16
	privateKeyLen  = 256 / 8
	signatureLen   = 64
	saltSize       = 16
	ikmSize        = 32
	cekSize        = 16
	nonceSize      = 12
	defaultTTL     = 24 * time.Hour
	drainLimit     = 4 << 10
)

var ErrInvalidSubscription = errors.New("invalid push subscription")

type TimeSource interface{ Now() time.Time }

type KeyPair struct {
	private        *ecdsa.PrivateKey
	privateEncoded string
	publicEncoded  string
}

func NewKeyPair() (*KeyPair, error) {
	generated, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, fmt.Errorf("generate vapid key: %w", err)
	}

	return newKeyPair(generated)
}

func KeyPairFromPrivate(encoded string) (*KeyPair, error) {
	raw, err := base64.RawURLEncoding.DecodeString(strings.TrimSpace(encoded))
	if err != nil {
		return nil, fmt.Errorf("decode vapid private key: %w", err)
	}

	if len(raw) != privateKeyLen {
		return nil, fmt.Errorf("vapid private key is %d bytes, want %d", len(raw), privateKeyLen)
	}

	generated, err := ecdsa.ParseRawPrivateKey(elliptic.P256(), raw)
	if err != nil {
		return nil, fmt.Errorf("vapid private key: %w", err)
	}

	return newKeyPair(generated)
}

func newKeyPair(private *ecdsa.PrivateKey) (*KeyPair, error) {
	scalar, err := private.Bytes()
	if err != nil {
		return nil, fmt.Errorf("encode vapid private key: %w", err)
	}

	public, err := private.PublicKey.Bytes()
	if err != nil {
		return nil, fmt.Errorf("encode vapid public key: %w", err)
	}

	if len(scalar) != privateKeyLen || len(public) != publicKeyLen {
		return nil, errors.New("vapid key has an unexpected size")
	}

	return &KeyPair{
		private:        private,
		privateEncoded: base64.RawURLEncoding.EncodeToString(scalar),
		publicEncoded:  base64.RawURLEncoding.EncodeToString(public),
	}, nil
}

func (k *KeyPair) Private() string { return k.privateEncoded }

func (k *KeyPair) Public() string { return k.publicEncoded }

type Subscription struct {
	Endpoint string
	P256dh   string
	Auth     string
}

type Message struct {
	Title string `json:"title"          validate:"required,max=120"`
	Body  string `json:"body,omitempty" validate:"max=500"`
	URL   string `json:"url,omitempty"  validate:"omitempty,startswith=/,max=500"`
	Tag   string `json:"tag,omitempty"  validate:"max=64"`
}

type Result struct {
	Status     int
	RetryAfter time.Duration
}

func (r Result) Success() bool { return r.Status >= 200 && r.Status < 300 }

func (r Result) Gone() bool { return r.Status == http.StatusNotFound || r.Status == http.StatusGone }

func (r Result) Retryable() bool {
	return r.Status == http.StatusTooManyRequests || r.Status >= http.StatusInternalServerError
}

type Sender interface {
	Send(ctx context.Context, subscription Subscription, payload []byte) (Result, error)
}

type Client struct {
	key  *KeyPair
	http *http.Client
	now  TimeSource
}

func NewClient(key *KeyPair, timeout time.Duration) *Client {
	return &Client{
		key: key,
		http: &http.Client{
			Timeout:   timeout,
			Transport: otelhttp.NewTransport(http.DefaultTransport),
		},
		now: wallClock{},
	}
}

type wallClock struct{}

func (wallClock) Now() time.Time { return time.Now() }

func ValidateSubscription(endpoint, p256dh, auth string) error {
	if _, err := validateEndpoint(endpoint); err != nil {
		return err
	}

	if _, err := decodePublicKey(p256dh); err != nil {
		return fmt.Errorf("%w: %s", ErrInvalidSubscription, err.Error())
	}

	if _, err := decodeAuth(auth); err != nil {
		return fmt.Errorf("%w: %s", ErrInvalidSubscription, err.Error())
	}

	return nil
}

func validateEndpoint(endpoint string) (*url.URL, error) {
	trimmed := strings.TrimSpace(endpoint)
	if trimmed == "" || len(trimmed) > endpointMaxLen {
		return nil, fmt.Errorf("%w: endpoint length", ErrInvalidSubscription)
	}

	parsed, err := url.Parse(trimmed)
	if err != nil {
		return nil, fmt.Errorf("%w: endpoint url", ErrInvalidSubscription)
	}

	if !validEndpointURL(parsed) {
		return nil, fmt.Errorf("%w: endpoint must be an https push URL", ErrInvalidSubscription)
	}

	host := strings.ToLower(strings.TrimSuffix(parsed.Hostname(), "."))
	if !allowedPushHost(host) {
		return nil, fmt.Errorf("%w: unsupported push service host", ErrInvalidSubscription)
	}

	return parsed, nil
}

func validEndpointURL(parsed *url.URL) bool {
	if parsed.Scheme != "https" || parsed.User != nil || parsed.Fragment != "" ||
		parsed.Host == "" || parsed.Path == "" || parsed.Path == "/" {
		return false
	}

	return parsed.Port() == "" || parsed.Port() == "443"
}

func allowedPushHost(host string) bool {
	switch host {
	case "fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com":
		return true
	default:
		return strings.HasSuffix(host, ".notify.windows.com")
	}
}

func decodePublicKey(raw string) (*ecdh.PublicKey, error) {
	decoded, err := decodeBase64URL(raw)
	if err != nil {
		return nil, errors.New("p256dh is not base64url")
	}

	if len(decoded) != publicKeyLen || decoded[0] != 0x04 {
		return nil, errors.New("p256dh is not an uncompressed P-256 point")
	}

	key, err := ecdh.P256().NewPublicKey(decoded)
	if err != nil {
		return nil, fmt.Errorf("p256dh: %w", err)
	}

	return key, nil
}

func decodeAuth(raw string) ([]byte, error) {
	decoded, err := decodeBase64URL(raw)
	if err != nil {
		return nil, errors.New("auth is not base64url")
	}

	if len(decoded) != authSecretLen {
		return nil, fmt.Errorf("auth is %d bytes, want %d", len(decoded), authSecretLen)
	}

	return decoded, nil
}

func decodeBase64URL(raw string) ([]byte, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil, errors.New("empty value")
	}

	if decoded, err := base64.RawURLEncoding.DecodeString(trimmed); err == nil {
		return decoded, nil
	}

	decoded, err := base64.URLEncoding.DecodeString(trimmed)
	if err != nil {
		return nil, fmt.Errorf("decode base64url: %w", err)
	}

	return decoded, nil
}

func (c *Client) Send(
	ctx context.Context,
	subscription Subscription,
	payload []byte,
) (Result, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Push.Send")
	defer endSpan()

	if len(payload) > maxPayload {
		return Result{}, fmt.Errorf("push payload is %d bytes, max %d", len(payload), maxPayload)
	}

	endpoint, err := validateEndpoint(subscription.Endpoint)
	if err != nil {
		return Result{}, err
	}

	receiver, err := decodePublicKey(subscription.P256dh)
	if err != nil {
		return Result{}, fmt.Errorf("%w: %w", ErrInvalidSubscription, err)
	}

	auth, err := decodeAuth(subscription.Auth)
	if err != nil {
		return Result{}, fmt.Errorf("%w: %w", ErrInvalidSubscription, err)
	}

	body, err := encrypt(payload, receiver, auth)
	if err != nil {
		return Result{}, err
	}

	request, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint.String(), bytes.NewReader(body))
	if err != nil {
		return Result{}, fmt.Errorf("build push request: %w", err)
	}

	authorization, err := c.vapidAuthorization(endpoint, c.now.Now())
	if err != nil {
		return Result{}, err
	}

	request.Header.Set("Authorization", authorization)
	request.Header.Set("Content-Encoding", "aes128gcm")
	request.Header.Set("Content-Type", "application/octet-stream")
	request.Header.Set("TTL", strconv.Itoa(int(defaultTTL/time.Second)))

	response, err := c.http.Do(request)
	if err != nil {
		return Result{}, fmt.Errorf("send push: %w", err)
	}

	defer func() {
		_, _ = io.Copy(io.Discard, io.LimitReader(response.Body, drainLimit))
		_ = response.Body.Close()
	}()

	return Result{
		Status:     response.StatusCode,
		RetryAfter: parseRetryAfter(response.Header.Get("Retry-After"), c.now.Now()),
	}, nil
}

func parseRetryAfter(raw string, now time.Time) time.Duration {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return 0
	}

	if seconds, err := strconv.Atoi(trimmed); err == nil && seconds > 0 {
		return time.Duration(seconds) * time.Second
	}

	at, err := http.ParseTime(trimmed)
	if err != nil || !at.After(now) {
		return 0
	}

	return at.Sub(now)
}

func (c *Client) vapidAuthorization(endpoint *url.URL, now time.Time) (string, error) {
	header, err := json.Marshal(map[string]string{"alg": "ES256", "typ": "JWT"})
	if err != nil {
		return "", fmt.Errorf("encode vapid header: %w", err)
	}

	claims := map[string]any{
		"aud": endpoint.Scheme + "://" + endpoint.Host,
		"exp": now.Add(vapidTTL).Unix(),
		"sub": vapidSubject,
	}

	payload, err := json.Marshal(claims)
	if err != nil {
		return "", fmt.Errorf("encode vapid claims: %w", err)
	}

	signingInput := base64.RawURLEncoding.EncodeToString(header) + "." +
		base64.RawURLEncoding.EncodeToString(payload)
	digest := sha256.Sum256([]byte(signingInput))

	r, s, err := ecdsa.Sign(rand.Reader, c.key.private, digest[:])
	if err != nil {
		return "", fmt.Errorf("sign vapid jwt: %w", err)
	}

	signature := make([]byte, signatureLen)
	r.FillBytes(signature[:signatureLen/2])
	s.FillBytes(signature[signatureLen/2:])
	token := signingInput + "." + base64.RawURLEncoding.EncodeToString(signature)

	return "vapid t=" + token + ", k=" + c.key.Public(), nil
}

func encrypt(payload []byte, receiver *ecdh.PublicKey, auth []byte) ([]byte, error) {
	ephemeral, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		return nil, fmt.Errorf("generate ephemeral key: %w", err)
	}

	shared, err := ephemeral.ECDH(receiver)
	if err != nil {
		return nil, fmt.Errorf("derive shared secret: %w", err)
	}

	salt := make([]byte, saltSize)
	if _, readErr := rand.Read(salt); readErr != nil {
		return nil, fmt.Errorf("push salt: %w", readErr)
	}

	uaPublic := receiver.Bytes()
	asPublic := ephemeral.PublicKey().Bytes()

	prkKey, err := hkdfExtract(shared, auth)
	if err != nil {
		return nil, err
	}

	keyInfo := append([]byte("WebPush: info\x00"), uaPublic...)
	keyInfo = append(keyInfo, asPublic...)

	ikm, err := hkdfExpand(prkKey, string(keyInfo), ikmSize)
	if err != nil {
		return nil, err
	}

	prk, err := hkdfExtract(ikm, salt)
	if err != nil {
		return nil, err
	}

	cek, err := hkdfExpand(prk, "Content-Encoding: aes128gcm\x00", cekSize)
	if err != nil {
		return nil, err
	}

	nonce, err := hkdfExpand(prk, "Content-Encoding: nonce\x00", nonceSize)
	if err != nil {
		return nil, err
	}

	plaintext := make([]byte, len(payload)+1)
	copy(plaintext, payload)
	plaintext[len(payload)] = 0x02

	ciphertext, err := sealAES(cek, nonce, plaintext)
	if err != nil {
		return nil, err
	}

	body := make([]byte, 0, saltSize+4+1+len(asPublic)+len(ciphertext))
	body = append(body, salt...)

	var size [4]byte
	binary.BigEndian.PutUint32(size[:], recordSize)
	body = append(body, size[:]...)
	body = append(body, publicKeyLen)
	body = append(body, asPublic...)
	body = append(body, ciphertext...)

	return body, nil
}

func hkdfExtract(secret, salt []byte) ([]byte, error) {
	derived, err := hkdf.Extract(sha256.New, secret, salt)
	if err != nil {
		return nil, fmt.Errorf("hkdf extract: %w", err)
	}

	return derived, nil
}

func hkdfExpand(prk []byte, info string, length int) ([]byte, error) {
	derived, err := hkdf.Expand(sha256.New, prk, info, length)
	if err != nil {
		return nil, fmt.Errorf("hkdf expand: %w", err)
	}

	return derived, nil
}

func sealAES(key, nonce, plaintext []byte) ([]byte, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, fmt.Errorf("aes cipher: %w", err)
	}

	aead, err := cipher.NewGCM(block)
	if err != nil {
		return nil, fmt.Errorf("aes gcm: %w", err)
	}

	return aead.Seal(nil, nonce, plaintext, nil), nil
}
