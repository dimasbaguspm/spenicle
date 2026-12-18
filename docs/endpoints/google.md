# Google sign-in and OAuth client

Root-only management routes (`GET /api/google`, `POST /api/google/client`,
`POST /api/auth/google/link`, `DELETE /api/auth/google`,
`POST /api/connections/google/authorize`) and public redirect routes
(`GET /api/auth/google`, `GET /api/auth/google/callback`).

- The shared Google OAuth client (`client_id`, `client_secret`) is sealed in `settings.google_client`,
  reusing the existing Gmail credentials and preserving its mailbox redirect URL. The secret is never
  returned. Both redirect URIs must be registered on the same Google Cloud OAuth client:
  `<origin>/api/auth/google/callback` and `<origin>/api/connections/google/callback`.
- `GET /api/google` returns `{client_configured, signin_linked, signin_email?, signin_linked_at?}`.
- Linking stores only `{sub, email, linked_at}` sealed in `settings.google_signin`, matched later by
  Google subject `sub` — never auto-linked by email.
- `GET /api/auth/google` redirects to Google with `openid email profile` and `prompt=select_account`
  when configured and linked; otherwise `302 /?google=unlinked`. The callback validates a signed
  state bound to the HttpOnly `spenicle_google_state` cookie, verifies the current owner session for
  linking, and issues the ordinary session cookie for login, then redirects to
  `/?google=signed-in`; the SPA consumes that marker before the route guard and records its local
  session memory (the cookie itself stays HttpOnly). Link success redirects to
  `/manage/access/google?google=linked`. Failures redirect to `/?google=denied|unlinked|failed`.
  The password route remains the master credential.
- `GET /api/bootstrap` carries `google_signin_enabled` only (no identity).
- Existing mailbox routes remain: `GET /api/connections`, `POST /api/connections/google` (legacy
  credentials form), `POST /api/connections/{ref}/revoke`, and the public Gmail callback.
