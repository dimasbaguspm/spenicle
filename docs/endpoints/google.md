# Google integration

One namespace owns the shared Google OAuth client, the owner Google sign-in link and the Gmail
mailbox grant. Root-only routes require the owner credential; the public routes are the browser
redirects Google sends back to.

| method | path | auth | purpose |
| --- | --- | --- | --- |
| `GET` | `/api/google` | root only | combined `{client, signin, mailbox}` status |
| `POST` | `/api/google/client` | root only | save or replace the shared OAuth client |
| `POST` | `/api/google/mailbox/authorize` | root only | start the Gmail mailbox authorisation |
| `POST` | `/api/google/mailbox/revoke` | root only | disconnect Gmail, keep the connection row |
| `POST` | `/api/google/signin/link` | root only | start linking the owner Google account |
| `POST` | `/api/google/signin/unlink` | root only | unlink Google sign-in; password remains master |
| `GET` | `/api/google/signin` | public | redirect to Google when configured and linked |
| `GET` | `/api/google/callback` | public | finish mailbox, login or link by the signed state purpose |

- The shared Google OAuth client (`client_id`, `client_secret`) is sealed in `settings.google_client`.
  The secret is never returned. One redirect URI must be registered on that Google Cloud OAuth
  client: `<origin>/api/google/callback`.
- `GET /api/google` answers `{"client":{"configured":bool},"signin":{"linked":bool,"email"?,"linked_at"?},"mailbox":{...}}`.
  The `mailbox` object is the connection shape (`provider`, `status`, optional `ref`, `account`,
  `scopes`, `access_expires_at`, `last_refreshed_at`, `revoked_at`), or
  `{"provider":"google","status":"disconnected"}`. Every mutating route answers the same combined
  document.
- `POST /api/google/mailbox/authorize` derives the callback from the request origin and sets the
  HttpOnly `spenicle_google_state` cookie (path `/api/google`, 10-minute TTL); the signed state's
  purpose is `mailbox`. `POST /api/google/mailbox/revoke` revokes the provider token best-effort
  and stamps `revoked_at`; a missing connection is `404 not_found`.
- `POST /api/google/signin/link` answers a Google authorize URL with `openid email profile` and
  `prompt=select_account`, purpose `link`. Linking stores only `{sub, email, linked_at}` sealed in
  `settings.google_signin`, matched later by Google subject `sub` — never auto-linked by email.
  `POST /api/google/signin/unlink` clears that record.
- `GET /api/google/signin` redirects to Google with purpose `login` when configured and linked;
  otherwise `302 /?google=unlinked`.
- `GET /api/google/callback` verifies the browser-bound state cookie and dispatches by the signed
  state purpose. Mailbox success redirects to `/manage/access/google?google=mailbox-linked`; login
  issues the ordinary session cookie and redirects to `/?google=signed-in` (the SPA consumes that
  marker before the route guard); link requires the current owner session and redirects to
  `/manage/access/google?google=linked`. Failures redirect to `/?google=denied|unlinked|failed` for
  login or `/manage/access/google?google=denied|failed` for link and mailbox.
- The password route remains the master credential. Google's own OAuth consent screen controls
  which accounts Google will authorize: while the app's publishing status is Testing, every
  account that signs in must be added as a Test user (or the app published); a Workspace admin
  can also block the client. `/?google=denied` covers both a cancelled prompt and Google refusing
  an account, and the callback logs the refused `error` code. The Google page shows the Test-user
  hint and offers **Change account** while linked; changing the account replaces the linked subject
  only when the new callback succeeds. A login callback whose Google subject does not match the
  linked account rejects the attempt, revokes and clears any existing browser session cookie so
  the old session cannot mask the rejection, and the SPA forgets its local session flag before the
  guard runs.
- `GET /api/bootstrap` carries `google_signin_enabled` only (no identity).
- Mailbox feed routes remain under `/api/intake*`; the mailbox screen reads the mailbox status from
  `GET /api/google`.
