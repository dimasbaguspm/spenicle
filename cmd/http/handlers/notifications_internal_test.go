package handlers

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/actor"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
)

type stubNotifications struct {
	state      notifications.State
	register   entity.PushSubscription
	created    bool
	revoke     entity.PushSubscription
	queued     int
	err        error
	gotSession string
	gotInput   notifications.RegisterInput
}

func (s *stubNotifications) State(context.Context) (notifications.State, error) {
	return s.state, s.err
}

func (s *stubNotifications) SetPreference(
	_ context.Context, kind string, enabled bool,
) (notifications.ActionPreference, error) {
	if s.err != nil {
		return notifications.ActionPreference{}, s.err
	}

	return notifications.ActionPreference{Kind: kind, Enabled: enabled}, nil
}

func (s *stubNotifications) RegisterSubscription(
	_ context.Context, in notifications.RegisterInput,
) (entity.PushSubscription, bool, error) {
	s.gotInput = in

	return s.register, s.created, s.err
}

func (s *stubNotifications) RevokeSubscription(
	context.Context, string,
) (entity.PushSubscription, error) {
	return s.revoke, s.err
}

func (s *stubNotifications) SendTest(_ context.Context, sessionRef string) (int, error) {
	s.gotSession = sessionRef

	return s.queued, s.err
}

func (s *stubNotifications) Notify(
	context.Context, string, string, entity.NotificationMessage,
) (int, error) {
	return s.queued, s.err
}

func notificationRequest(method, path, body string, withActor bool) *http.Request {
	request := httptest.NewRequest(method, path, strings.NewReader(body))
	if withActor {
		request = request.WithContext(actor.With(request.Context(),
			actor.From{Kind: constant.AuditActorUser, Ref: "0123456789abcdef0123456789abcdef"}))
	}

	return request
}

func TestGetNotificationsKeepsEmptyActionsAnArray(t *testing.T) {
	server := New(Deps{
		Notifications: &stubNotifications{state: notifications.State{PublicKey: "pub"}},
		MaxBodyBytes:  1 << 20,
	})
	recorder := httptest.NewRecorder()
	server.GetNotifications(recorder, notificationRequest(http.MethodGet, "/api/notifications", "", false))

	if recorder.Code != http.StatusOK {
		t.Fatalf("status = %d", recorder.Code)
	}

	if !strings.Contains(recorder.Body.String(), `"actions":[]`) {
		t.Fatalf("body = %s", recorder.Body.String())
	}
}

func TestPatchNotificationPreference(t *testing.T) {
	cases := []struct {
		name    string
		body    string
		stubErr error
		status  int
		code    string
		want    string
	}{
		{name: "disabled is accepted", body: `{"kind":"x","enabled":false}`, status: 200, want: `"enabled":false`},
		{name: "enabled is accepted", body: `{"kind":"x","enabled":true}`, status: 200, want: `"enabled":true`},
		{name: "missing enabled", body: `{"kind":"x"}`, status: 422, code: "invalid_request"},
		{name: "missing kind", body: `{"enabled":true}`, status: 422, code: "invalid_request"},
		{name: "unknown action", body: `{"kind":"x","enabled":true}`, stubErr: notifications.ErrUnknownAction, status: 422, code: "invalid_request"},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			server := New(Deps{
				Notifications: &stubNotifications{err: testCase.stubErr},
				MaxBodyBytes:  1 << 20,
			})
			recorder := httptest.NewRecorder()
			server.PatchNotificationPreference(recorder, notificationRequest(
				http.MethodPatch, "/api/notifications/preferences", testCase.body, false))

			assertNotificationResponse(t, recorder, testCase.status, testCase.code, testCase.want)
		})
	}
}

func TestRegisterPushSubscriptionUsesTheSessionAndValidates(t *testing.T) {
	createdAt := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)
	sub := entity.PushSubscription{Ref: "0123456789abcdef0123456789abcdef", CreatedAt: createdAt}
	body := `{"endpoint":"https://fcm.googleapis.com/fcm/send/abc","keys":{"p256dh":"key","auth":"auth"}}`

	cases := []struct {
		name    string
		body    string
		created bool
		stubErr error
		status  int
		code    string
		want    string
	}{
		{name: "new subscription", body: body, created: true, status: 201, want: `"ref":"0123456789abcdef0123456789abcdef"`},
		{name: "re-registered subscription", body: body, created: false, status: 200, want: `"ref":"0123456789abcdef0123456789abcdef"`},
		{name: "missing keys", body: `{"endpoint":"https://fcm.googleapis.com/fcm/send/abc"}`, status: 422, code: "invalid_request"},
		{name: "invalid endpoint", body: body, stubErr: notifications.ErrInvalidSubscription, status: 422, code: "invalid_request"},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			stub := &stubNotifications{register: sub, created: testCase.created, err: testCase.stubErr}
			server := New(Deps{Notifications: stub, MaxBodyBytes: 1 << 20})
			recorder := httptest.NewRecorder()
			server.RegisterPushSubscription(recorder, notificationRequest(
				http.MethodPost, "/api/notifications/subscriptions", testCase.body, true))

			assertNotificationResponse(t, recorder, testCase.status, testCase.code, testCase.want)

			if testCase.status < 300 && stub.gotInput.SessionRef != "0123456789abcdef0123456789abcdef" {
				t.Fatalf("session = %q", stub.gotInput.SessionRef)
			}
		})
	}
}

func TestRevokePushSubscriptionResponses(t *testing.T) {
	revokedAt := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)
	sub := entity.PushSubscription{
		Ref:       "0123456789abcdef0123456789abcdef",
		CreatedAt: revokedAt,
		RevokedAt: &revokedAt,
	}

	cases := []struct {
		name    string
		path    string
		stubErr error
		status  int
		code    string
		want    string
	}{
		{name: "revoked", path: "/api/notifications/subscriptions/0123456789abcdef0123456789abcdef/revoke", status: 200, want: `"revoked_at"`},
		{name: "unknown ref", path: "/api/notifications/subscriptions/0123456789abcdef0123456789abcdef/revoke", stubErr: entity.ErrNotFound, status: 404, code: "not_found"},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			server := New(Deps{Notifications: &stubNotifications{revoke: sub, err: testCase.stubErr}})
			request := httptest.NewRequest(http.MethodPost, testCase.path, http.NoBody)
			request.SetPathValue("ref", "0123456789abcdef0123456789abcdef")
			recorder := httptest.NewRecorder()
			server.RevokePushSubscription(recorder, request)

			assertNotificationResponse(t, recorder, testCase.status, testCase.code, testCase.want)
		})
	}
}

func TestSendTestNotification(t *testing.T) {
	cases := []struct {
		name       string
		withActor  bool
		stubErr    error
		queued     int
		status     int
		code       string
		want       string
		wantQueued int
	}{
		{name: "queued", withActor: true, queued: 1, status: 202, want: `"queued":1`},
		{name: "no session", status: 401, code: "unauthorized"},
		{name: "no subscription", withActor: true, stubErr: notifications.ErrNoSubscription, status: 409, code: "no_subscription"},
		{name: "rate limited", withActor: true, stubErr: notifications.ErrRateLimited, status: 429, code: "rate_limited"},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			stub := &stubNotifications{queued: testCase.queued, err: testCase.stubErr}
			server := New(Deps{Notifications: stub})
			recorder := httptest.NewRecorder()
			server.SendTestNotification(recorder, notificationRequest(
				http.MethodPost, "/api/notifications/test", "", testCase.withActor))

			assertNotificationResponse(t, recorder, testCase.status, testCase.code, testCase.want)
		})
	}
}

func assertNotificationResponse(
	t *testing.T,
	recorder *httptest.ResponseRecorder,
	status int,
	code, want string,
) {
	t.Helper()

	if recorder.Code != status {
		t.Fatalf("status = %d, want %d (body %s)", recorder.Code, status, recorder.Body.String())
	}

	if strings.Contains(want, `"enabled"`) || strings.Contains(want, `"queued"`) || strings.Contains(want, `"ref"`) {
		var body map[string]any
		if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
			t.Fatalf("decode body: %v", err)
		}
	}

	if want != "" && !strings.Contains(recorder.Body.String(), want) {
		t.Fatalf("body = %s, want it to contain %s", recorder.Body.String(), want)
	}

	if code == "" {
		return
	}

	var answer struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &answer); err != nil {
		t.Fatalf("decode error: %v", err)
	}

	if answer.Error.Code != code {
		t.Fatalf("code = %q, want %q", answer.Error.Code, code)
	}
}
