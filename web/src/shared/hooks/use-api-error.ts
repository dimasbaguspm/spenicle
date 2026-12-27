import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import { isApiError } from '@/shared/api/error'

/**
 * The codes with a sentence in the catalog. A code that is not here is not a failure to report: it
 * is one this client has no words for yet, and `error.unknown` says so without leaking the API's own
 * English — `message` is developer prose (`"no payee <ref>"`, `"name failed required"`), and the
 * only thing a screen needs from a failure is the sentence for its code.
 *
 * Closing the list is the point: `error.*` in the catalog and this array move together.
 */
const knownCodes = [
  'unknown',
  'internal_error',
  'degraded',
  'invalid_password',
  'weak_password',
  'setup_required',
  'setup_conflict',
  'base_currency_locked',
  'empty_setup',
  'forbidden',
  'not_found',
  'gone',
  'invalid_request',
  'invalid_json',
  'unknown_reference',
  'invalid_state',
  'unsupported_currency',
  'unsupported_patch',
  'empty_patch',
  'invalid_split',
  'duplicate',
  'in_use',
  'archived',
  'no_subscription',
  'rate_limited',
  'timeout',
  'snaptojson_key_invalid',
  'snaptojson_schema_invalid',
  'extraction_key_invalid',
  'extraction_schema_invalid',
  'extraction_model_invalid',
  'database_exists',
  'assistant_not_configured',
  'assistant_provider_invalid',
  'assistant_proposal_closed',
] as const

type KnownCode = (typeof knownCodes)[number]

const isKnown = (code: string): code is KnownCode =>
  (knownCodes as readonly string[]).includes(code)

/**
 * One failed request, as a sentence. Every screen that shows a failure calls this instead of reading
 * `error.message`, so the words follow the language and the API's own prose never reaches a reader.
 *
 * `trace_id` is not here on purpose: it belongs beside the sentence, not inside it, so a screen can
 * keep it under a disclosure and a report can still be joined to a span.
 */
export function useApiError(): (error: unknown) => string {
  const { t } = useTranslation()

  return useCallback(
    (error: unknown) => {
      if (!isApiError(error)) {
        return t('error.unknown')
      }

      return isKnown(error.code) ? t(`error.${error.code}`) : t('error.unknown')
    },
    [t],
  )
}

/**
 * The same sentence, for the many places that hold a mutation's failure as "something or nothing"
 * and must hand a form an `undefined` rather than a message. Kept here so no screen writes the
 * `null` test itself, in three slightly different ways.
 */
export function useOptionalApiError(): (error: unknown) => string | undefined {
  const text = useApiError()

  return useCallback(
    (error: unknown) => (error === null || error === undefined ? undefined : text(error)),
    [text],
  )
}
