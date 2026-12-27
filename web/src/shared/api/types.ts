import type { components, operations, paths } from '@/shared/api/generated'

import type { CategoryTotal, MonthTotal } from './analytics'

export type { components, operations }
export * from './analytics'
export type Paths = paths

type Schemas = components['schemas']

/**
 * A schema as the API sends it: `openapi-typescript` marks every field optional because the
 * Go struct carries no `required`, so `-?` and `Exclude<, undefined>` put the value back,
 * recursing through objects and arrays.
 */
export type Fixed<T> = T extends readonly (infer Item)[]
  ? Fixed<Item>[]
  : T extends object
    ? { [Key in keyof T]-?: Fixed<Exclude<T[Key], undefined>> }
    : Exclude<T, undefined>

/**
 * A response field whose Go tag is `omitempty` is genuinely absent sometimes, and `Fixed`
 * would claim it is there. Opening it again is what keeps this module honest.
 */
type Omitted<T, Key extends keyof T> = Omit<T, Key> & { [Field in Key]?: T[Field] }

/**
 * Request bodies keep the schema's own optionality: on the way in, an absent field is an
 * instruction ("leave it alone"), never a missing value.
 */
/** Request metadata is free-form JSON; openapi-typescript models a bare object as empty. */
type MetadataCarrier<T> = Omit<T, 'metadata'> & { metadata?: Record<string, unknown> }
export type AccountCreate = MetadataCarrier<Schemas['accountCreateRequest']>
export type AccountPatch = MetadataCarrier<Schemas['accountPatchRequest']>
export type EntryCreate = Schemas['postEntryRequest']
export type EntryPatch = Schemas['entryPatchRequest']
export type CaptureReview = Schemas['capturePatchRequest']
export type ImportReview = Schemas['importReviewRequest']
export type ImportRowPatch = Schemas['importRowPatchRequest']
export type PayeeCreate = MetadataCarrier<Schemas['payeeCreateRequest']>
export type PayeePatch = MetadataCarrier<Schemas['payeePatchRequest']>
export type TokenCreate = Schemas['tokenCreateRequest']

/** The journal's read side: `actor_ref` is absent for the worker's own runs. */
export type AuditRow = Omitted<Fixed<Schemas['auditResponse']>, 'actor_ref'>

/** One pair on one day, as the rate rail priced it. */
export type Rate = Fixed<Schemas['rateResponse']>

/** One day's stored sheet: every pair it carries, and the days a sheet exists for. */
export type RateSheet = Fixed<Schemas['rateSheetResponse']>

/** The page envelope's own `meta`, with the one field a full page omits made optional again. */
type PagedMeta<Envelope> = Omit<
  Fixed<Envelope extends { meta: infer EnvelopeMeta } ? EnvelopeMeta : never>,
  'next_cursor'
> & { next_cursor?: string }

/** A list envelope: one row list, and a `meta` whose cursor says whether another page exists. */
export type Paged<Envelope, Key extends keyof Envelope, Row> = Omit<
  Fixed<Envelope>,
  Key | 'meta'
> & { [Field in Key]: Row[] } & { meta: PagedMeta<Envelope> }

export type Account = Omitted<
  Fixed<Schemas['accountResponse']>,
  'credit_card' | 'icon' | 'metadata' | 'parent_ref'
>
export type AccountDetail = Omitted<
  Fixed<Schemas['accountDetailResponse']>,
  'credit_card' | 'icon' | 'metadata' | 'parent_ref'
>
export type AccountSummary = Fixed<Schemas['accountSummary']>
export type Currency = Fixed<Schemas['currencyResponse']>

export type Posting = Fixed<Schemas['postingResponse']>
export type Entry = Omitted<
  Fixed<Schemas['entryResponse']>,
  | 'idempotency_key'
  | 'note'
  | 'payee'
  | 'reversed_at'
  | 'running_balance_minor'
  | 'reversal_of_ref'
  | 'reversed_by_ref'
>
export type PayeeSummary = Fixed<Schemas['payeeSummary']>

/** A running balance is a decimal minor-unit string, present only with `with_balance=true`. */
export type EntryBalance = NonNullable<Entry['running_balance_minor']>

export type Capture = Omitted<
  Fixed<Schemas['captureResponse']>,
  | 'draft_json'
  | 'extraction_model'
  | 'extraction_rail'
  | 'job_ref'
  | 'raw_text'
  | 'resolution_note'
  | 'resolved_at'
  | 'resolved_entry_ref'
  | 'suggested_category_ref'
>
/** An approval answers the capture and the entry it posted, both always present. */
export type CaptureApproval = {
  capture: Capture
  entry: Entry
}

export type Payee = Omitted<
  Fixed<Schemas['payeeResponse']>,
  'default_account_ref' | 'default_category_ref' | 'lat_e6' | 'lng_e6' | 'metadata'
>
export type RecurringRule = Omitted<
  Fixed<Schemas['recurringResponse']>,
  'category_ref' | 'day_of_month' | 'ends_on'
>

export type Settings = Fixed<Schemas['settingsResponse']>
export type SnapToJSON = Omitted<Fixed<Schemas['snapToJSONResponse']>, 'schema_id'>
export type SnapToJSONPatch = Schemas['snapToJSONPatchRequest']
export type ExtractionProviderInfo = Omitted<
  Fixed<Schemas['extractionProviderResponse']>,
  'model' | 'schema_id'
>
export type Extraction = Omit<Fixed<Schemas['extractionResponse']>, 'active' | 'providers'> & {
  active?: string
  providers: ExtractionProviderInfo[]
}
export type ExtractionPatch = Schemas['extractionPatchRequest']
export type IntegrationCapability = Fixed<Schemas['integrationCapabilityResponse']>
export type IntegrationProviderInfo = Omitted<
  Fixed<Schemas['integrationProviderResponse']>,
  'model' | 'schema_id'
>
export type Integrations = Omit<Fixed<Schemas['integrationsResponse']>, 'providers'> & {
  providers: IntegrationProviderInfo[]
}
export type IntegrationsPatch = Schemas['integrationsPatchRequest']
export type NotificationAction = Fixed<Schemas['notificationActionResponse']>
export type Notifications = Fixed<Schemas['notificationsResponse']>
export type PushSubscriptionInfo = Omitted<Fixed<Schemas['pushSubscriptionResponse']>, 'revoked_at'>
export type Dashboard = Omitted<
  Fixed<Schemas['dashboardResponse']>,
  | 'top_category'
  | 'budget_ref'
  | 'budget_account_ref'
  | 'budget_account_name'
  | 'budget_left_minor'
  | 'budget_pct'
> & {
  top_category?: Fixed<Schemas['topCategoryResponse']>
  budget_ref?: string
  budget_account_ref?: string
  budget_account_name?: string
  budget_left_minor?: string
  budget_pct?: number
}

/** One monthly budget with its derived spending for the chosen month. */
export type Budget = Fixed<Schemas['budgetResponse']>
export type BudgetCreate = Schemas['budgetCreateRequest']
export type BudgetPatch = Schemas['budgetPatchRequest']
export type BudgetMonth = Fixed<Schemas['budgetMonthResponse']>
export type BudgetDetail = { budget: Budget; history: BudgetMonth[] }
export type Bootstrap = Fixed<Schemas['bootstrapResponse']>
export type LedgerSetup = Schemas['setupRequest']
export type PasswordChange = Omitted<Fixed<Schemas['passwordChangeResponse']>, 'token'> & {
  token?: TokenIssued
}
export type Meta = Omit<Fixed<Schemas['metaResponse']>, 'accounts' | 'payees' | 'recurring'> & {
  accounts: Account[]
  payees: Payee[]
  recurring: RecurringRule[]
}

export type Token = Omitted<
  Fixed<Schemas['tokenResponse']>,
  'expires_at' | 'last_used_at' | 'revoked_at'
>
export type TokenIssued = Omitted<
  Fixed<Schemas['tokenIssuedResponse']>,
  'expires_at' | 'last_used_at' | 'revoked_at'
>

/** A batch without its rows: the list route never inlines them, so the detail adds them back. */
export type ImportBatch = Omitted<
  Fixed<Schemas['importBatchResponse']>,
  'committed_at' | 'rejected_at' | 'rows'
>
export type ImportRow = Omitted<
  Fixed<Schemas['importRowResponse']>,
  'category_ref' | 'clash_entry_ref' | 'clash_kind' | 'payee_ref' | 'suggested_category_ref'
>
export type ImportDetail = ImportBatch & { rows: ImportRow[] }
export type ImportEvent = Omitted<Fixed<Schemas['importEventResponse']>, 'payload' | 'row_index'>

/** The mailbox grant: secrets never leave the server, so the screen reads state, account and scopes. */
export type Connection = Omitted<
  Fixed<Schemas['connectionResponse']>,
  'ref' | 'account' | 'scopes' | 'access_expires_at' | 'last_refreshed_at' | 'revoked_at'
>
export type ConnectionStart = Fixed<Schemas['connectionStartResponse']>
export type IntakeConfig = Fixed<Schemas['intakeConfigResponse']>
export type IntakeResult = Fixed<Schemas['intakeResultResponse']>
/** One polled mail: who sent it, what it says, and the capture it became. */
export type MailMessage = Omitted<
  Fixed<Schemas['mailMessageResponse']>,
  'capture_ref' | 'message_id_header' | 'skip_reason' | 'superseded_by' | 'thread_ref'
>
/** One mail, open: the same row plus the body the retention window may already have cleared. */
export type MailMessageDetail = Omitted<
  Fixed<Schemas['mailMessageDetailResponse']>,
  | 'capture_ref'
  | 'content_purged_at'
  | 'message_id_header'
  | 'provider_revision'
  | 'skip_reason'
  | 'superseded_by'
  | 'thread_ref'
>
/** A rule is a pattern, where to look and which category answers; it suggests, it never posts. */
export type Rule = Fixed<Schemas['ruleResponse']>
export type RuleCreate = Schemas['ruleCreateRequest']
export type RulePatch = Schemas['rulePatchRequest']
export type Suggestion = Omitted<Fixed<Schemas['suggestResponse']>, 'rule_ref'>

/** A saved analytics view: what to ask (namespace) and how to draw the answer (chart). */
export type CustomQuery = Fixed<Schemas['customQueryResponse']>
export type CustomQueryCreate = Schemas['customQueryCreateRequest']
export type CustomQueryPatch = Schemas['customQueryPatchRequest']
export type CustomRun = Omitted<
  Fixed<Schemas['customQueryRunResponse']>,
  'months' | 'categories'
> & {
  months?: MonthTotal[]
  categories?: CategoryTotal[]
}
export type ExportJob = Omitted<
  Fixed<Schemas['exportResponse']>,
  'counts' | 'error_message' | 'expires_at' | 'finished_at' | 'from' | 'started_at' | 'to'
>

/** The register's query, as the wire takes it: what a URL may narrow. */
export type EntryFilters = NonNullable<Paths['/api/entries']['get']['parameters']['query']>

/** A rule as the two writes take it: one shape for the create, one for the patch. */
export type RecurringCreate =
  Paths['/api/recurring']['post']['requestBody']['content']['application/json']
export type RecurringPatch =
  Paths['/api/recurring/{ref}']['patch']['requestBody']['content']['application/json']

/** A job as the queue takes it: a format, and an optional window. */
export type ExportCreate =
  Paths['/api/exports']['post']['requestBody']['content']['application/json']

/**
 * One signed-in device: the session row, never the credential. `revoked_at` and `last_used_at` are
 * `omitempty` on the Go struct, so a row that was never revoked and never used arrives without
 * them — `Fixed` would claim both are there, and every device would read as signed out.
 */
export type Session = Omitted<Fixed<Schemas['sessionResponse']>, 'revoked_at' | 'last_used_at'>
