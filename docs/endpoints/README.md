# Endpoints

One file per route. Every file answers the same questions in the same order:

`Auth` · `Purpose` · `Upstream` · `Downstream` · `Path / query params` · `Body` ·
`Response` · `Errors` · `Limitations` · `Sequence` (mermaid).

Planned and deliberately unshipped decisions are in [`planned.md`](./planned.md); the live routes are all listed below.

The machine-readable form of these pages is [`openapi.json`](../../openapi.json) at the
repo root and is also served publicly at `GET /api/openapi.json`, so an agent can read the live
contract without a credential. It is OpenAPI 3.1: one operation per route, carrying the group,
the scope and the credential scheme the route table declares. It is generated — `make openapi` —
from the annotation block above each handler and joined with the table in `cmd/http/routes/`;
never edit it by hand, and change the page here when you change the block.
| method | path | purpose | file |
| --- | --- | --- | --- |
| `GET` | `/api/openapi.json` | public OpenAPI 3.1 document for this build | [`GET_api_openapi.md`](./GET_api_openapi.md) |
| `GET` | `/api/bootstrap` | public mode: ledger opened, password still the generated one | [`GET_api_bootstrap.md`](./GET_api_bootstrap.md) |
| `POST` | `/api/auth/sign-in` | exchange the instance password for a session cookie (public) | [`POST_api_auth_sign-in.md`](./POST_api_auth_sign-in.md) |
| `POST` | `/api/auth/sign-out` | revoke this device's session and clear the cookie (public) | [`POST_api_auth_sign-out.md`](./POST_api_auth_sign-out.md) |
| `GET` | `/api/google` | combined Google client, sign-in and mailbox status (root only) | [`google.md`](./google.md) |
| `POST` | `/api/google/client` | save or replace the shared Google OAuth client (root only) | [`google.md`](./google.md) |
| `POST` | `/api/google/mailbox/authorize` | start Gmail mailbox authorisation with the stored client (root only) | [`google.md`](./google.md) |
| `POST` | `/api/google/mailbox/revoke` | disconnect Gmail, keep the connection row (root only) | [`google.md`](./google.md) |
| `POST` | `/api/google/signin/link` | start linking the owner Google account (root only) | [`google.md`](./google.md) |
| `POST` | `/api/google/signin/unlink` | unlink Google sign-in; password remains master (root only) | [`google.md`](./google.md) |
| `GET` | `/api/google/signin` | start Google sign-in redirect when configured and linked (public) | [`google.md`](./google.md) |
| `GET` | `/api/google/callback` | finish mailbox, login or link OAuth redirect, state-cookie bound (public) | [`google.md`](./google.md) |
| `GET` | `/api/sessions` | every device signed in, newest first | [`GET_api_sessions.md`](./GET_api_sessions.md) |
| `POST` | `/api/sessions/{ref}/revoke` | sign one device out, keep its row | [`POST_api_sessions_ref_revoke.md`](./POST_api_sessions_ref_revoke.md) |
| `GET` | `/api/databases` | list databases and the active one (root only) | [`GET_api_databases.md`](./GET_api_databases.md) |
| `POST` | `/api/databases` | create an independent named database (root only) | [`POST_api_databases.md`](./POST_api_databases.md) |
| `POST` | `/api/databases/switch` | switch this browser's active database and session (root only) | [`POST_api_databases_switch.md`](./POST_api_databases_switch.md) |
| `GET` | `/healthz` | liveness, build and schema fingerprint | [`GET_healthz.md`](./GET_healthz.md) |
| `POST` | `/api/password` | rotate the instance password, optionally minting a token | [`POST_api_password.md`](./POST_api_password.md) |
| `GET` | `/api/settings` | the in-app settings the shell reads | [`GET_api_settings.md`](./GET_api_settings.md) |
| `PATCH` | `/api/settings` | rename the owner; no other field is patchable | [`PATCH_api_settings.md`](./PATCH_api_settings.md) |
| `GET` | `/api/settings/snaptojson` | legacy receipt-reading status (`enabled`, `schema_id`), never the key (root only) | [`GET_api_settings_snaptojson.md`](./GET_api_settings_snaptojson.md) |
| `PATCH` | `/api/settings/snaptojson` | save the SnapToJSON key and schema_id (root only) | [`PATCH_api_settings_snaptojson.md`](./PATCH_api_settings_snaptojson.md) |
| `DELETE` | `/api/settings/snaptojson` | clear the saved key and schema_id and turn receipt reading off (root only) | [`DELETE_api_settings_snaptojson.md`](./DELETE_api_settings_snaptojson.md) |
| `GET` | `/api/settings/integrations` | receipt reading and AI chat providers, saved keys, usage (root only) | [`GET_api_settings_integrations.md`](./GET_api_settings_integrations.md) |
| `PATCH` | `/api/settings/integrations` | select a capability provider or save a provider key (root only) | [`PATCH_api_settings_integrations.md`](./PATCH_api_settings_integrations.md) |
| `DELETE` | `/api/settings/integrations` | remove a saved provider key and clear its usage (root only) | [`DELETE_api_settings_integrations.md`](./DELETE_api_settings_integrations.md) |
| `GET` | `/api/settings/extraction` | extraction providers, saved/active state, schema_id/model, never a key (root only) | [`GET_api_settings_extraction.md`](./GET_api_settings_extraction.md) |
| `PATCH` | `/api/settings/extraction` | save one provider's key/schema_id/model and make it active (root only) | [`PATCH_api_settings_extraction.md`](./PATCH_api_settings_extraction.md) |
| `DELETE` | `/api/settings/extraction` | remove a saved provider (or all); refuses while it still polls (root only) | [`DELETE_api_settings_extraction.md`](./DELETE_api_settings_extraction.md) |
| `GET` | `/api/assistant` | assistant provider status and saved OpenAI-compatible choices (root only) | [`GET_api_assistant.md`](./GET_api_assistant.md) |
| `PATCH` | `/api/assistant` | choose the assistant provider or turn the assistant off (root only) | [`PATCH_api_assistant.md`](./PATCH_api_assistant.md) |
| `GET` | `/api/assistant/conversations` | every assistant conversation, newest first (root only) | [`GET_api_assistant_conversations.md`](./GET_api_assistant_conversations.md) |
| `POST` | `/api/assistant/conversations` | start an assistant conversation (root only) | [`POST_api_assistant_conversations.md`](./POST_api_assistant_conversations.md) |
| `GET` | `/api/assistant/conversations/{ref}` | one conversation with messages and proposals (root only) | [`GET_api_assistant_conversations_ref.md`](./GET_api_assistant_conversations_ref.md) |
| `POST` | `/api/assistant/conversations/{ref}/messages` | send a message and run the provider tool loop (root only) | [`POST_api_assistant_conversations_ref_messages.md`](./POST_api_assistant_conversations_ref_messages.md) |
| `POST` | `/api/assistant/proposals/{ref}/apply` | apply a pending proposal through imports (root only) | [`POST_api_assistant_proposals_ref_apply.md`](./POST_api_assistant_proposals_ref_apply.md) |
| `POST` | `/api/assistant/proposals/{ref}/reject` | reject a pending proposal (root only) | [`POST_api_assistant_proposals_ref_reject.md`](./POST_api_assistant_proposals_ref_reject.md) |
| `GET` | `/api/meta` | bootstrap payload: settings, accounts, payees, recurring rules, currencies | [`GET_api_meta.md`](./GET_api_meta.md) |
| `GET` | `/api/accounts` | every account with the balance the ledger implies | [`GET_api_accounts.md`](./GET_api_accounts.md) |
| `POST` | `/api/accounts` | create an account or a category | [`POST_api_accounts.md`](./POST_api_accounts.md) |
| `PATCH` | `/api/accounts/{ref}` | rename, re-icon, set metadata, reparent, archive an account | [`PATCH_api_accounts_ref.md`](./PATCH_api_accounts_ref.md) |
| `POST` | `/api/accounts/merge` | fold one account into another and archive it | [`POST_api_accounts_merge.md`](./POST_api_accounts_merge.md) |
| `POST` | `/api/payees` | create a payee with optional defaults and metadata | [`POST_api_payees.md`](./POST_api_payees.md) |
| `PATCH` | `/api/payees/{ref}` | rename, re-default, set metadata, archive a payee | [`PATCH_api_payees_ref.md`](./PATCH_api_payees_ref.md) |
| `POST` | `/api/icons` | upload or fetch a PNG, WebP, SVG or GIF entity icon (root only) | [`POST_api_icons.md`](./POST_api_icons.md) |
| `GET` | `/api/icons/{hash}` | read an uploaded icon by its content hash (root only) | [`GET_api_icons_hash.md`](./GET_api_icons_hash.md) |
| `GET` | `/api/notifications` | VAPID public key and registered action preferences (root only) | [`GET_api_notifications.md`](./GET_api_notifications.md) |
| `PATCH` | `/api/notifications/preferences` | store one registered action preference (root only) | [`PATCH_api_notifications_preferences.md`](./PATCH_api_notifications_preferences.md) |
| `POST` | `/api/notifications/subscriptions` | register a browser push subscription (root only) | [`POST_api_notifications_subscriptions.md`](./POST_api_notifications_subscriptions.md) |
| `POST` | `/api/notifications/subscriptions/{ref}/revoke` | revoke a browser push subscription (root only) | [`POST_api_notifications_subscriptions_ref_revoke.md`](./POST_api_notifications_subscriptions_ref_revoke.md) |
| `POST` | `/api/notifications/test` | queue a test push for every connected device (root only) | [`POST_api_notifications_test.md`](./POST_api_notifications_test.md) |
| `GET` | `/api/payees` | every payee with its default accounts | [`GET_api_payees.md`](./GET_api_payees.md) |
| `POST` | `/api/payees/merge` | fold one payee into another and archive it | [`POST_api_payees_merge.md`](./POST_api_payees_merge.md) |
| `GET` | `/api/recurring` | every recurring rule, soonest due first | [`GET_api_recurring.md`](./GET_api_recurring.md) |
| `POST` | `/api/recurring` | create a recurring rule | [`POST_api_recurring.md`](./POST_api_recurring.md) |
| `PATCH` | `/api/recurring/{ref}` | steer a recurring rule | [`PATCH_api_recurring_ref.md`](./PATCH_api_recurring_ref.md) |
| `GET` | `/api/entries` | list the ledger, newest first | [`GET_api_entries.md`](./GET_api_entries.md) |
| `GET` | `/api/notes/suggestions` | notes already used in live entries, for a note field | [`GET_api_notes_suggestions.md`](./GET_api_notes_suggestions.md) |
| `POST` | `/api/entries` | post one balanced entry | [`POST_api_entries.md`](./POST_api_entries.md) |
| `PATCH` | `/api/entries/{ref}` | reverse an entry (write its reversal), undo a reversal pair, or correct it | [`PATCH_api_entries_ref.md`](./PATCH_api_entries_ref.md) |
| `POST` | `/api/entries/reclassify` | move a batch of entries to one category | [`POST_api_entries_reclassify.md`](./POST_api_entries_reclassify.md) |
| `GET` | `/api/entries/{ref}` | one entry with its postings | [`GET_api_entries_ref.md`](./GET_api_entries_ref.md) |
| `GET` | `/api/captures` | the review queue | [`GET_api_captures.md`](./GET_api_captures.md) |
| `POST` | `/api/captures` | park something unconfirmed | [`POST_api_captures.md`](./POST_api_captures.md) |
| `PATCH` | `/api/captures/{ref}` | approve, reject or retry a capture | [`PATCH_api_captures_ref.md`](./PATCH_api_captures_ref.md) |
| `GET` | `/api/captures/{ref}/artifact` | download the document behind a capture | [`GET_api_captures_ref_artifact.md`](./GET_api_captures_ref_artifact.md) |
| `POST` | `/api/imports` | upload a CSV statement as a reviewable draft | [`POST_api_imports.md`](./POST_api_imports.md) |
| `GET` | `/api/imports` | every statement batch, newest first | [`GET_api_imports.md`](./GET_api_imports.md) |
| `GET` | `/api/imports/{ref}` | one batch with its rows | [`GET_api_imports_ref.md`](./GET_api_imports_ref.md) |
| `PATCH` | `/api/imports/{ref}/rows/{index}` | edit, accept or skip one drafted row | [`PATCH_api_imports_rows.md`](./PATCH_api_imports_rows.md) |
| `PATCH` | `/api/imports/{ref}` | commit the draft or reject it, one body action | [`PATCH_api_imports_ref.md`](./PATCH_api_imports_ref.md) |
| `GET` | `/api/imports/{ref}/events` | the append-only log of one batch | [`GET_api_imports_ref_events.md`](./GET_api_imports_ref_events.md) |
| `GET` | `/api/analytics/months` | spend and income per calendar month, filtered by entry dimensions | [`GET_api_analytics_months.md`](./GET_api_analytics_months.md) |
| `GET` | `/api/analytics/categories` | spend per category for a range, filtered, with optional parent roll-up or prior window | [`GET_api_analytics_categories.md`](./GET_api_analytics_categories.md) |
| `GET` | `/api/analytics/overview` | the whole brief in one filtered read: months, roots, payees, money accounts, stats, prior window | [`GET_api_analytics_overview.md`](./GET_api_analytics_overview.md) |
| `GET` | `/api/analytics/payees` | payees ranked with spend, income, frequency, average ticket and prior window | [`GET_api_analytics_payees.md`](./GET_api_analytics_payees.md) |
| `GET` | `/api/analytics/accounts` | filtered account flows, transfer split and net-worth series | [`GET_api_analytics_accounts.md`](./GET_api_analytics_accounts.md) |
| `GET` | `/api/analytics/habits` | weekday/day rhythm, source mix, recurring share and largest expenses | [`GET_api_analytics_habits.md`](./GET_api_analytics_habits.md) |
| `POST` | `/api/analytics/custom` | save a named analytics view | [`POST_api_analytics_custom.md`](./POST_api_analytics_custom.md) |
| `PATCH` | `/api/analytics/custom/{ref}` | rename or re-chart a saved view | [`PATCH_api_analytics_custom_ref.md`](./PATCH_api_analytics_custom_ref.md) |
| `GET` | `/api/analytics/custom/{ref}` | run a saved view over a window | [`GET_api_analytics_custom_ref.md`](./GET_api_analytics_custom_ref.md) |
| `GET` | `/api/dashboard` | the landing tiles in one response | [`GET_api_dashboard.md`](./GET_api_dashboard.md) |
| `GET` | `/api/budgets` | every monthly budget and how much is left in the chosen month | [`GET_api_budgets.md`](./GET_api_budgets.md) |
| `POST` | `/api/budgets` | create a monthly budget for an expense category | [`POST_api_budgets.md`](./POST_api_budgets.md) |
| `GET` | `/api/budgets/{ref}` | one budget with its month-by-month history | [`GET_api_budgets_ref.md`](./GET_api_budgets_ref.md) |
| `PATCH` | `/api/budgets/{ref}` | change a budget amount or archive it | [`PATCH_api_budgets_ref.md`](./PATCH_api_budgets_ref.md) |
| `GET` | `/api/categorization/rules` | the deterministic category rules, oldest first | [`GET_api_categorization_rules.md`](./GET_api_categorization_rules.md) |
| `POST` | `/api/categorization/rules` | teach one rule: a pattern, a field and a category | [`POST_api_categorization_rules.md`](./POST_api_categorization_rules.md) |
| `PATCH` | `/api/categorization/rules/{ref}` | repoint, reprioritise or archive a rule | [`PATCH_api_categorization_rules_ref.md`](./PATCH_api_categorization_rules_ref.md) |
| `GET` | `/api/categorization/suggest` | the category this payee or text would get, and why | [`GET_api_categorization_suggest.md`](./GET_api_categorization_suggest.md) |
| `POST` | `/api/setup` | open the ledger with a base currency and optional opening balances | [`POST_api_setup.md`](./POST_api_setup.md) |
| `GET` | `/api/rates` | the cached ECB reference rate for one day | [`GET_api_rates.md`](./GET_api_rates.md) |
| `GET` | `/api/audit` | the journal: what changed, who changed it | [`GET_api_audit.md`](./GET_api_audit.md) |
| `POST` | `/api/tokens` | mint a scoped, non-root credential (root only) | [`POST_api_tokens.md`](./POST_api_tokens.md) |
| `GET` | `/api/tokens` | every issued token, never its secret (root only) | [`GET_api_tokens.md`](./GET_api_tokens.md) |
| `POST` | `/api/tokens/{ref}/revoke` | revoke a token; the row stays (root only) | [`POST_api_tokens_ref_revoke.md`](./POST_api_tokens_ref_revoke.md) |
| `GET` | `/api/intake` | the watchlist and whether the mailbox is polled | [`GET_api_intake.md`](./GET_api_intake.md) |
| `PATCH` | `/api/intake` | turn polling on, replace the watchlist | [`PATCH_api_intake.md`](./PATCH_api_intake.md) |
| `POST` | `/api/intake/run` | poll the mailbox once, now | [`POST_api_intake_run.md`](./POST_api_intake_run.md) |
| `GET` | `/api/intake/messages` | the mail the watchlist brought in, searchable | [`GET_api_intake_messages.md`](./GET_api_intake_messages.md) |
| `GET` | `/api/intake/messages/{ref}` | one mail with its body, and what it became | [`GET_api_intake_messages_ref.md`](./GET_api_intake_messages_ref.md) |
| `POST` | `/api/intake/messages/{ref}/refresh` | the latest state of one mail | [`POST_api_intake_messages_ref_refresh.md`](./POST_api_intake_messages_ref_refresh.md) |
| `POST` | `/api/intake/messages/{ref}/capture` | turn a stored mail into a capture now | [`POST_api_intake_messages_ref_capture.md`](./POST_api_intake_messages_ref_capture.md) |
| `POST` | `/api/exports` | queue an export the worker renders | [`POST_api_exports.md`](./POST_api_exports.md) |
| `GET` | `/api/exports` | every export job, newest first | [`GET_api_exports.md`](./GET_api_exports.md) |
| `GET` | `/api/exports/{ref}` | one export job and its status | [`GET_api_exports_ref.md`](./GET_api_exports_ref.md) |
| `GET` | `/api/exports/{ref}/events` | the append-only log of one job | [`GET_api_exports_ref_events.md`](./GET_api_exports_ref_events.md) |
| `GET` | `/api/exports/{ref}/download` | the rendered document or zip | [`GET_api_exports_ref_download.md`](./GET_api_exports_ref_download.md) |

## Credentials, in one place

Every route sits in one of three groups, and no page repeats the shared answers. `public`
needs no credential. `root` needs the owner — a session cookie; a token never reaches it.
`scoped` needs a token carrying the scope declared on that route's own line in
`cmd/http/routes/`; a session reaches it too, a token without the scope is `403`.

- **The cookie.** A browser sends the `spenicle_session` cookie that
  [`POST /api/auth/sign-in`](./POST_api_auth_sign-in.md) set — HttpOnly, `SameSite=Lax`,
  `Secure` over TLS, 90 days sliding, one row per device. It never travels in a header and
  no script can read it.
- **No open mode.** The first boot writes the owner row with a password it generates and
  prints **once**, to the process log. There is no window in which a reachable instance
  answers without a credential: the wizard at `/setup` is the only screen a browser may reach
  holding nothing, its first field takes that printed password and signs in with it, and
  [`POST /api/setup`](./POST_api_setup.md) then replaces it with yours while it locks the base
  currency and posts the opening balances. Lose the printed password and you are not
  locked out for long — delete the database and boot again — but the sealed receipts go
  with it.
- **Two transports, two audiences.** A browser sends the `spenicle_session` cookie and is
  the root credential. An agent sends `Authorization: Bearer <token>` and reaches only the
  scoped routes its token names. An explicit header outranks the cookie: a request that
  names a token is judged on that token, so a revoked one is refused instead of quietly
  falling back to the browser's session.
- **Two refusals, in order.** No credential at all is `401 unauthorized`; a credential that
  exists but lacks the group or the scope is `403 forbidden`.

Every route answers as a span named `Handler.<Group>.<Action>` under the request's
`<method> <route pattern>` span; [`../observability.md`](../observability.md) is what that span,
the matching metric and the `trace_id` on its log lines mean.
