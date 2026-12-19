package handlers

import (
	"context"
	"net/http"

	"github.com/dimasbaguspm/spenicle/internal/common/actor"
	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
)

type notificationActionResponse struct {
	Kind    string `json:"kind"`
	Enabled bool   `json:"enabled"`
}

type notificationsResponse struct {
	VAPIDPublicKey string                       `json:"vapid_public_key"`
	Actions        []notificationActionResponse `json:"actions"`
}

type notificationPreferenceRequest struct {
	Kind    string `json:"kind"    validate:"required,min=1,max=64"`
	Enabled *bool  `json:"enabled" validate:"required"`
}

type pushKeysRequest struct {
	P256dh string `json:"p256dh" validate:"required,max=200"`
	Auth   string `json:"auth"   validate:"required,max=100"`
}

type pushSubscriptionRequest struct {
	Endpoint string          `json:"endpoint" validate:"required,url,max=2048"`
	Keys     pushKeysRequest `json:"keys"`
}

type pushSubscriptionResponse struct {
	Ref       string `json:"ref"         pattern:"^[0-9a-f]{32}$"`
	CreatedAt string `format:"date-time" json:"created_at"`
	RevokedAt string `format:"date-time" json:"revoked_at,omitempty"`
}

type testNotificationResponse struct {
	Queued int `json:"queued"`
}

// @Summary     Web Push configuration and the dormant action registry
// @Description Returns the VAPID public key and every registered action with its stored preference. The production registry is empty today, so `actions` is always `[]` until a feature registers one.
// @Tags        notifications
// @Produce     json
// @Success     200 {object} notificationsResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/notifications [get]
func (s *Server) GetNotifications(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Notifications.Get")
	defer endSpan()

	state, err := s.deps.Notifications.State(ctx)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	actions := make([]notificationActionResponse, 0, len(state.Actions))
	for _, action := range state.Actions {
		actions = append(actions, notificationActionResponse{
			Kind: action.Kind, Enabled: action.Enabled,
		})
	}

	httpx.WriteJSON(w, http.StatusOK, notificationsResponse{
		VAPIDPublicKey: state.PublicKey,
		Actions:        actions,
	})
}

// @Summary     Toggle one registered notification action
// @Description Stores the global preference for one action kind. A kind that no feature registered is refused; the production registry is empty, so this route answers `422 invalid_request` for every kind until an action ships.
// @Tags        notifications
// @Accept      json
// @Param       body body notificationPreferenceRequest true "the preference to store"
// @Produce     json
// @Success     200 {object} notificationActionResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/notifications/preferences [patch]
func (s *Server) PatchNotificationPreference(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Notifications.PatchPreference")
	defer endSpan()

	var request notificationPreferenceRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	saved, err := s.deps.Notifications.SetPreference(ctx, request.Kind, *request.Enabled)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, notificationActionResponse{
		Kind: saved.Kind, Enabled: saved.Enabled,
	})
}

// @Summary     Register this browser's push subscription
// @Description Sealed and tied to the calling session. The endpoint must be HTTPS on a known push-provider host and the keys must be a valid uncompressed P-256 point and 16-byte auth secret. Registering the same endpoint again reactivates the row under the current session.
// @Tags        notifications
// @Accept      json
// @Param       body body pushSubscriptionRequest true "the browser subscription"
// @Produce     json
// @Success     201 {object} pushSubscriptionResponse
// @Success     200 {object} pushSubscriptionResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     422 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/notifications/subscriptions [post]
func (s *Server) RegisterPushSubscription(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Notifications.RegisterSubscription")
	defer endSpan()

	sessionRef, ok := notificationSessionRef(ctx, w)
	if !ok {
		return
	}

	var request pushSubscriptionRequest
	if !bindBody(w, r, s.deps.MaxBodyBytes, &request) {
		return
	}

	saved, created, err := s.deps.Notifications.RegisterSubscription(ctx, notifications.RegisterInput{
		SessionRef: sessionRef,
		Endpoint:   request.Endpoint,
		P256dh:     request.Keys.P256dh,
		Auth:       request.Keys.Auth,
	})
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}

	httpx.WriteJSON(w, status, toPushSubscriptionResponse(saved))
}

// @Summary     Revoke one push subscription and keep the row
// @Description Stamps `revoked_at`; the delivery worker stops targeting the browser immediately. Revoking the same ref again is idempotent.
// @Tags        notifications
// @Param       ref path string true "push subscription ref"
// @Produce     json
// @Success     200 {object} pushSubscriptionResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     404 {object} httpx.ErrorBody
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/notifications/subscriptions/{ref}/revoke [post]
func (s *Server) RevokePushSubscription(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Notifications.RevokeSubscription")
	defer endSpan()

	var path pathRefRequest
	if err := bindPath(r, &path); err != nil {
		writeInvalid(w, err)

		return
	}

	revoked, err := s.deps.Notifications.RevokeSubscription(ctx, path.Ref)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusOK, toPushSubscriptionResponse(revoked))
}

// @Summary     Queue one test push to every connected device
// @Description The only producer in this foundation. One outbox row per active subscription across every live session, so every connected device receives the test; delivered by the worker; limited to one request per 30 seconds per session.
// @Tags        notifications
// @Produce     json
// @Success     202 {object} testNotificationResponse
// @Failure     401 {object} httpx.ErrorBody
// @Failure     403 {object} httpx.ErrorBody
// @Failure     409 {object} httpx.ErrorBody "no_subscription"
// @Failure     429 {object} httpx.ErrorBody "rate_limited"
// @Failure     500 {object} httpx.ErrorBody
// @Router      /api/notifications/test [post]
func (s *Server) SendTestNotification(w http.ResponseWriter, r *http.Request) {
	ctx, endSpan := telemetry.StartSpan(r.Context(), "Handler.Notifications.SendTest")
	defer endSpan()

	sessionRef, ok := notificationSessionRef(ctx, w)
	if !ok {
		return
	}

	queued, err := s.deps.Notifications.SendTest(ctx, sessionRef)
	if err != nil {
		s.writeClassified(ctx, w, err)

		return
	}

	httpx.WriteJSON(w, http.StatusAccepted, testNotificationResponse{Queued: queued})
}

func notificationSessionRef(ctx context.Context, w http.ResponseWriter) (string, bool) {
	who := actor.Of(ctx)
	if who.Kind != constant.AuditActorUser || who.Ref == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized", "a browser session is required")

		return "", false
	}

	return who.Ref, true
}

func toPushSubscriptionResponse(subscription entity.PushSubscription) pushSubscriptionResponse {
	response := pushSubscriptionResponse{
		Ref:       subscription.Ref,
		CreatedAt: subscription.CreatedAt.Format(constant.TimestampLayout),
	}

	if subscription.RevokedAt != nil {
		response.RevokedAt = subscription.RevokedAt.Format(constant.TimestampLayout)
	}

	return response
}
