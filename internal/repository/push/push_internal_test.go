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
	"io"
	"math/big"
	"net/http"
	"strings"
	"testing"
	"time"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func receiverKeys(t *testing.T) (*ecdh.PrivateKey, string, string) {
	t.Helper()

	privateKey, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		t.Fatalf("receiver key: %v", err)
	}

	auth := make([]byte, 16)
	if _, err := rand.Read(auth); err != nil {
		t.Fatalf("auth: %v", err)
	}

	return privateKey,
		base64.RawURLEncoding.EncodeToString(privateKey.PublicKey().Bytes()),
		base64.RawURLEncoding.EncodeToString(auth)
}

func TestKeyPairRoundTrip(t *testing.T) {
	key, err := NewKeyPair()
	if err != nil {
		t.Fatalf("new key: %v", err)
	}

	if key.Private() == "" || key.Public() == "" {
		t.Fatal("key pair is empty")
	}

	restored, err := KeyPairFromPrivate(key.Private())
	if err != nil {
		t.Fatalf("restore key: %v", err)
	}

	if restored.Public() != key.Public() {
		t.Fatalf("public key = %q, want %q", restored.Public(), key.Public())
	}

	if _, err := KeyPairFromPrivate("not-base64!"); err == nil {
		t.Fatal("garbage private key must fail")
	}

	if _, err := KeyPairFromPrivate(base64.RawURLEncoding.EncodeToString(make([]byte, 32))); err == nil {
		t.Fatal("zero private key must fail")
	}
}

func TestValidateSubscription(t *testing.T) {
	_, p256dh, auth := receiverKeys(t)
	_, otherP256dh, otherAuth := receiverKeys(t)

	cases := []struct {
		name     string
		endpoint string
		p256dh   string
		auth     string
		wantErr  bool
	}{
		{name: "fcm", endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: p256dh, auth: auth},
		{name: "mozilla", endpoint: "https://updates.push.services.mozilla.com/wps/abc", p256dh: p256dh, auth: auth},
		{name: "apple", endpoint: "https://web.push.apple.com/abc", p256dh: p256dh, auth: auth},
		{name: "windows", endpoint: "https://wns2-test.notify.windows.com/w/?token=abc", p256dh: p256dh, auth: auth},
		{name: "plain http", endpoint: "http://fcm.googleapis.com/fcm/send/abc", p256dh: p256dh, auth: auth, wantErr: true},
		{name: "unknown host", endpoint: "https://example.com/push/abc", p256dh: p256dh, auth: auth, wantErr: true},
		{name: "localhost", endpoint: "https://localhost/push/abc", p256dh: p256dh, auth: auth, wantErr: true},
		{name: "user info", endpoint: "https://a@fcm.googleapis.com/fcm/send/abc", p256dh: p256dh, auth: auth, wantErr: true},
		{name: "port", endpoint: "https://fcm.googleapis.com:8443/fcm/send/abc", p256dh: p256dh, auth: auth, wantErr: true},
		{name: "bad p256dh", endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: "bad", auth: auth, wantErr: true},
		{name: "bad auth", endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: p256dh, auth: "bad", wantErr: true},
		{name: "short auth", endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: otherP256dh, auth: otherAuth[:4], wantErr: true},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			err := ValidateSubscription(testCase.endpoint, testCase.p256dh, testCase.auth)
			if testCase.wantErr && err == nil {
				t.Fatal("expected an error")
			}

			if !testCase.wantErr && err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
		})
	}
}

func TestEncryptRoundTrip(t *testing.T) {
	receiver, _, authRaw := receiverKeys(t)

	auth, err := base64.RawURLEncoding.DecodeString(authRaw)
	if err != nil {
		t.Fatalf("decode auth: %v", err)
	}

	payload := []byte(`{"title":"Spenicle","body":"hello"}`)

	body, err := encrypt(payload, receiver.PublicKey(), auth)
	if err != nil {
		t.Fatalf("encrypt: %v", err)
	}

	decrypted := decryptForTest(t, receiver, auth, body)

	if !bytes.Equal(decrypted, append(payload, 0x02)) {
		t.Fatalf("decrypted = %q", decrypted)
	}
}

func decryptForTest(t *testing.T, receiver *ecdh.PrivateKey, auth, body []byte) []byte {
	t.Helper()

	requireTrue(t, "body length", len(body) >= 16+4+1+65+16)

	salt := body[:16]
	record := binary.BigEndian.Uint32(body[16:20])
	requireEqual(t, "record size", record, uint32(recordSize))

	idLen := int(body[20])
	asPublic := body[21 : 21+idLen]
	ciphertext := body[21+idLen:]

	senderKey, err := ecdh.P256().NewPublicKey(asPublic)
	requireNoError(t, err, "ephemeral key")

	shared, err := receiver.ECDH(senderKey)
	requireNoError(t, err, "shared")

	prkKey, err := hkdf.Extract(sha256.New, shared, auth)
	requireNoError(t, err, "extract ikm")

	uaPublic := receiver.PublicKey().Bytes()
	info := append([]byte("WebPush: info\x00"), uaPublic...)
	info = append(info, asPublic...)

	ikm, err := hkdf.Expand(sha256.New, prkKey, string(info), 32)
	requireNoError(t, err, "expand ikm")

	prk, err := hkdf.Extract(sha256.New, ikm, salt)
	requireNoError(t, err, "extract prk")

	cek, err := hkdf.Expand(sha256.New, prk, "Content-Encoding: aes128gcm\x00", 16)
	requireNoError(t, err, "expand cek")

	nonce, err := hkdf.Expand(sha256.New, prk, "Content-Encoding: nonce\x00", 12)
	requireNoError(t, err, "expand nonce")

	block, err := aes.NewCipher(cek)
	requireNoError(t, err, "aes")

	aead, err := cipher.NewGCM(block)
	requireNoError(t, err, "gcm")

	plain, err := aead.Open(nil, nonce, ciphertext, nil)
	requireNoError(t, err, "open")

	return plain
}

func TestVAPIDAuthorizationVerifies(t *testing.T) {
	key, err := NewKeyPair()
	requireNoError(t, err, "key")

	client := &Client{key: key, now: fixedClock{at: time.Unix(1_700_000_000, 0)}}
	endpoint, endpointErr := validateEndpoint("https://fcm.googleapis.com/fcm/send/abc")
	requireNoError(t, endpointErr, "endpoint")

	header, err := client.vapidAuthorization(endpoint, time.Unix(1_700_000_000, 0))
	requireNoError(t, err, "vapid")
	requireTrue(t, "vapid prefix", strings.HasPrefix(header, "vapid t="))

	parts := strings.Split(strings.TrimPrefix(header, "vapid t="), ", k=")
	requireEqual(t, "vapid parts", len(parts), 2)
	requireEqual(t, "vapid public key", parts[1], key.Public())

	tokenParts := strings.Split(parts[0], ".")
	requireEqual(t, "jwt parts", len(tokenParts), 3)

	payload, err := base64.RawURLEncoding.DecodeString(tokenParts[1])
	requireNoError(t, err, "decode claims")

	var claims struct {
		Aud string `json:"aud"`
		Exp int64  `json:"exp"`
		Sub string `json:"sub"`
	}
	requireNoError(t, json.Unmarshal(payload, &claims), "claims")
	requireEqual(t, "aud", claims.Aud, "https://fcm.googleapis.com")
	requireEqual(t, "exp", claims.Exp, time.Unix(1_700_000_000, 0).Add(vapidTTL).Unix())
	requireEqual(t, "sub", claims.Sub, vapidSubject)

	publicRaw, err := base64.RawURLEncoding.DecodeString(key.Public())
	requireNoError(t, err, "decode public")

	publicKey, err := ecdsa.ParseUncompressedPublicKey(elliptic.P256(), publicRaw)
	requireNoError(t, err, "parse public key")

	signature, err := base64.RawURLEncoding.DecodeString(tokenParts[2])
	requireNoError(t, err, "decode signature")

	digest := sha256.Sum256([]byte(tokenParts[0] + "." + tokenParts[1]))
	verifyR := new(big.Int).SetBytes(signature[:32])
	verifyS := new(big.Int).SetBytes(signature[32:])
	requireTrue(t, "vapid signature", ecdsa.Verify(publicKey, digest[:], verifyR, verifyS))
}

type fixedClock struct{ at time.Time }

func (c fixedClock) Now() time.Time { return c.at }

type sendCase struct {
	status    int
	success   bool
	gone      bool
	retryable bool
}

func TestClientSendAndClassify(t *testing.T) {
	receiver, p256dh, auth := receiverKeys(t)
	authRaw, _ := base64.RawURLEncoding.DecodeString(auth)

	key, err := NewKeyPair()
	requireNoError(t, err, "key")

	statusCases := []sendCase{
		{status: http.StatusCreated, success: true},
		{status: http.StatusOK, success: true},
		{status: http.StatusNotFound, gone: true},
		{status: http.StatusGone, gone: true},
		{status: http.StatusTooManyRequests, retryable: true},
		{status: http.StatusInternalServerError, retryable: true},
		{status: http.StatusBadRequest},
	}

	for _, testCase := range statusCases {
		t.Run(http.StatusText(testCase.status), func(t *testing.T) {
			runSendCase(t, key, receiver, modelSubscription(p256dh, auth), authRaw, testCase)
		})
	}
}

func modelSubscription(p256dh, auth string) Subscription {
	return Subscription{
		Endpoint: "https://fcm.googleapis.com/fcm/send/abc",
		P256dh:   p256dh,
		Auth:     auth,
	}
}

func runSendCase(
	t *testing.T,
	key *KeyPair,
	receiver *ecdh.PrivateKey,
	subscription Subscription,
	authRaw []byte,
	testCase sendCase,
) {
	t.Helper()

	var captured *http.Request
	var capturedBody []byte

	client := &Client{
		key: key,
		http: &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
			captured = r
			capturedBody, _ = io.ReadAll(r.Body)

			return &http.Response{
				StatusCode: testCase.status,
				Header:     http.Header{"Retry-After": []string{"7"}},
				Body:       io.NopCloser(bytes.NewReader(nil)),
			}, nil
		})},
		now: fixedClock{at: time.Unix(1_700_000_000, 0)},
	}

	payload := []byte(`{"title":"Spenicle","body":"test","url":"/settings/notifications"}`)
	result, err := client.Send(t.Context(), subscription, payload)
	requireNoError(t, err, "send")
	requireEqual(t, "result status", result.Status, testCase.status)
	requireEqual(t, "success", result.Success(), testCase.success)
	requireEqual(t, "gone", result.Gone(), testCase.gone)
	requireEqual(t, "retryable", result.Retryable(), testCase.retryable)

	if result.Status == http.StatusTooManyRequests {
		requireEqual(t, "retry after", result.RetryAfter, 7*time.Second)
	}

	requireTrue(t, "request sent", captured != nil)
	requireEqual(t, "content encoding", captured.Header.Get("Content-Encoding"), "aes128gcm")
	requireEqual(t, "ttl", captured.Header.Get("TTL"), "86400")
	requireTrue(t, "vapid header", strings.HasPrefix(captured.Header.Get("Authorization"), "vapid t="))

	plain := decryptForTest(t, receiver, authRaw, capturedBody)
	requireTrue(t, "decrypted", bytes.Equal(plain, append(payload, 0x02)))
}

func TestClientSendRefusesBadSubscription(t *testing.T) {
	key, _ := NewKeyPair()
	client := NewClient(key, time.Second)

	cases := []struct {
		name string
		sub  Subscription
	}{
		{name: "bad host", sub: Subscription{Endpoint: "https://example.com/x", P256dh: "x", Auth: "y"}},
		{name: "bad keys", sub: Subscription{Endpoint: "https://fcm.googleapis.com/x", P256dh: "x", Auth: "y"}},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			if _, err := client.Send(context.Background(), testCase.sub, []byte("x")); !errors.Is(err, ErrInvalidSubscription) && err == nil {
				t.Fatalf("error = %v", err)
			}
		})
	}
}

func TestParseRetryAfter(t *testing.T) {
	now := time.Unix(1_700_000_000, 0)
	cases := []struct {
		name string
		raw  string
		want time.Duration
	}{
		{name: "seconds", raw: "10", want: 10 * time.Second},
		{name: "http date", raw: now.Add(30 * time.Second).UTC().Format(http.TimeFormat), want: 30 * time.Second},
		{name: "past", raw: now.Add(-time.Minute).UTC().Format(http.TimeFormat), want: 0},
		{name: "garbage", raw: "soon", want: 0},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			if got := parseRetryAfter(testCase.raw, now); got != testCase.want {
				t.Fatalf("got %s, want %s", got, testCase.want)
			}
		})
	}
}

func requireNoError(t *testing.T, err error, label string) {
	t.Helper()

	if err != nil {
		t.Fatalf("%s: %v", label, err)
	}
}

func requireEqual[T comparable](t *testing.T, label string, got, want T) {
	t.Helper()

	if got != want {
		t.Fatalf("%s = %v, want %v", label, got, want)
	}
}

func requireTrue(t *testing.T, label string, ok bool) {
	t.Helper()

	if !ok {
		t.Fatalf("%s is false", label)
	}
}
