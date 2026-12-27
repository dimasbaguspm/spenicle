package routes

import (
	"net/http"

	"github.com/dimasbaguspm/spenicle/cmd/http/handlers"
)

// RootRoutes are the ones only the owner may call, so no token can ever mint
// another credential of any kind, end a session, or lock the currency.
func RootRoutes(api *handlers.Server) []Route {
	return append([]Route{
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
		root(http.MethodGet, "/api/settings/integrations", api.GetIntegrations),
		root(http.MethodPatch, "/api/settings/integrations", api.PatchIntegrations),
		root(http.MethodDelete, "/api/settings/integrations", api.DeleteIntegrations),
		root(http.MethodGet, "/api/tokens", api.ListTokens),
		root(http.MethodPost, "/api/tokens", api.CreateToken),
		root(http.MethodPost, "/api/tokens/{ref}/revoke", api.RevokeToken),
		root(http.MethodGet, "/api/sessions", api.ListSessions),
		root(http.MethodPost, "/api/sessions/{ref}/revoke", api.RevokeSession),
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
		root(http.MethodGet, "/api/assistant", api.GetAssistantStatus),
		root(http.MethodPatch, "/api/assistant", api.ConfigureAssistant),
		root(http.MethodGet, "/api/assistant/conversations", api.ListAssistantConversations),
		root(http.MethodPost, "/api/assistant/conversations", api.CreateAssistantConversation),
		root(http.MethodGet, "/api/assistant/conversations/{ref}", api.GetAssistantConversation),
		root(http.MethodPost, "/api/assistant/conversations/{ref}/messages", api.SendAssistantMessage),
		root(http.MethodPost, "/api/assistant/proposals/{ref}/apply", api.ApplyAssistantProposal),
		root(http.MethodPost, "/api/assistant/proposals/{ref}/reject", api.RejectAssistantProposal),
	}, googleRootRoutes(api)...)
}
