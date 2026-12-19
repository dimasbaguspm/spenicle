package routes

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
)

// RootRoutes are the ones only the owner may call, so no token can ever mint
// another credential of any kind, end a session, or lock the currency.
func RootRoutes(api *handlers.Server) []Route {
	return []Route{
		root(http.MethodPost, "/api/setup", api.Setup),
		root(http.MethodGet, "/api/databases", api.GetDatabases),
		root(http.MethodPost, "/api/databases", api.CreateDatabase),
		root(http.MethodPost, "/api/databases/switch", api.SwitchDatabase),
		root(http.MethodPost, "/api/password", api.ChangePassword),
		root(http.MethodPatch, "/api/settings", api.PatchSettings),
		root(http.MethodGet, "/api/settings/snaptojson", api.GetSnapToJSON),
		root(http.MethodPatch, "/api/settings/snaptojson", api.PatchSnapToJSON),
		root(http.MethodDelete, "/api/settings/snaptojson", api.DeleteSnapToJSON),
		root(http.MethodGet, "/api/settings/extraction", api.GetExtraction),
		root(http.MethodPatch, "/api/settings/extraction", api.PatchExtraction),
		root(http.MethodDelete, "/api/settings/extraction", api.DeleteExtraction),
		root(http.MethodGet, "/api/tokens", api.ListTokens),
		root(http.MethodPost, "/api/tokens", api.CreateToken),
		root(http.MethodPost, "/api/tokens/{ref}/revoke", api.RevokeToken),
		root(http.MethodGet, "/api/sessions", api.ListSessions),
		root(http.MethodPost, "/api/sessions/{ref}/revoke", api.RevokeSession),
		root(http.MethodGet, "/api/connections", api.GetConnection),
		root(http.MethodPost, "/api/connections/google", api.StartConnection),
		root(http.MethodPost, "/api/connections/google/authorize", api.StartStoredConnection),
		root(http.MethodPost, "/api/connections/{ref}/revoke", api.RevokeConnection),
		root(http.MethodGet, "/api/google", api.GetGoogle),
		root(http.MethodPost, "/api/google/client", api.SaveGoogleClient),
		root(http.MethodPost, "/api/auth/google/link", api.StartGoogleSignInLink),
		root(http.MethodDelete, "/api/auth/google", api.UnlinkGoogleSignIn),
		root(http.MethodGet, "/api/intake", api.GetIntakeConfig),
		root(http.MethodPatch, "/api/intake", api.PatchIntakeConfig),
		root(http.MethodPost, "/api/intake/run", api.RunIntake),
		root(http.MethodGet, "/api/intake/messages", api.ListIntakeMessages),
		root(http.MethodGet, "/api/intake/messages/{ref}", api.GetIntakeMessage),
		root(http.MethodPost, "/api/intake/messages/{ref}/refresh", api.RefreshIntakeMessage),
		root(http.MethodPost, "/api/intake/messages/{ref}/capture", api.CaptureIntakeMessage),
		root(http.MethodPost, "/api/icons", api.UploadIcon),
		root(http.MethodGet, "/api/icons/{hash}", api.GetIcon),
		root(http.MethodGet, "/api/notifications", api.GetNotifications),
		root(http.MethodPatch, "/api/notifications/preferences", api.PatchNotificationPreference),
		root(http.MethodPost, "/api/notifications/subscriptions", api.RegisterPushSubscription),
		root(http.MethodPost, "/api/notifications/subscriptions/{ref}/revoke", api.RevokePushSubscription),
		root(http.MethodPost, "/api/notifications/test", api.SendTestNotification),
	}
}
