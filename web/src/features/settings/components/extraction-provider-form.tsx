import { useTranslation } from 'react-i18next'

import { cn } from '@/shared/lib/cn'
import { Field } from '@/shared/ui/primitives/field'
import { PasswordInput } from '@/shared/ui/primitives/password-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'

type ProviderFormValue = {
  kind: string
  models: string[]
  saved: boolean
  model?: string | undefined
  schema_id?: string | undefined
}

/** The key and model fields inside the provider credentials dialog. */
export function ExtractionProviderForm({
  formId,
  provider,
  apiKey,
  schemaId,
  effectiveModel,
  needsModel,
  needsSchema,
  error,
  onApiKey,
  onSchemaId,
  onModel,
  onSubmit,
}: {
  formId: string
  provider: ProviderFormValue
  apiKey: string
  schemaId: string
  effectiveModel: string
  needsModel: boolean
  needsSchema: boolean
  error: string | undefined
  onApiKey: (next: string) => void
  onSchemaId: (next: string) => void
  onModel: (next: string) => void
  onSubmit: () => void
}) {
  const { t } = useTranslation()

  return (
    <form
      id={formId}
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <div className="space-y-1.5">
        <Field label={t('reading.apiKey')}>
          <PasswordInput
            name="extraction-api-key"
            autoComplete="off"
            value={apiKey}
            placeholder={t(
              provider.saved ? 'reading.apiKeyReplacePlaceholder' : 'reading.apiKeyPlaceholder',
            )}
            aria-label={t('reading.apiKey')}
            onChange={(event) => {
              onApiKey(event.target.value)
            }}
          />
        </Field>
        <Text as="p" tone="caption" className="text-text-faint">
          {t(provider.saved ? 'reading.apiKeySavedHint' : 'reading.apiKeyHint')}
        </Text>
      </div>

      {needsSchema ? (
        <div className="space-y-1.5">
          <Field label={t('reading.schemaID')}>
            <TextInput
              name="extraction-schema-id"
              autoComplete="off"
              value={schemaId}
              placeholder={t('reading.schemaPlaceholder')}
              aria-label={t('reading.schemaID')}
              onChange={(event) => {
                onSchemaId(event.target.value)
              }}
            />
          </Field>
          <Text as="p" tone="caption" className="text-text-faint">
            {t('reading.schemaHint')}
          </Text>
        </div>
      ) : null}

      {needsModel ? (
        <div className="space-y-2">
          <Field label={t('reading.model')}>
            <TextInput
              name="extraction-model"
              autoComplete="off"
              value={effectiveModel}
              placeholder={provider.models[0] ?? ''}
              aria-label={t('reading.model')}
              onChange={(event) => {
                onModel(event.target.value)
              }}
            />
          </Field>
          {provider.models.length === 0 ? null : (
            <fieldset className="m-0 min-w-0 space-y-2 border-0 p-0">
              <legend className="sr-only">{t('reading.modelSuggestions')}</legend>
              <div className="flex flex-wrap gap-2">
                {provider.models.map((suggestion) => {
                  const chosen = effectiveModel.trim() === suggestion

                  return (
                    <button
                      key={suggestion}
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => {
                        onModel(suggestion)
                      }}
                      className={cn(
                        'inline-flex min-h-10 items-center rounded-full border px-3 text-xs transition-colors sm:min-h-8',
                        'focus-visible:ring-primary/50 focus-visible:ring-2 focus-visible:outline-none',
                        chosen
                          ? 'border-primary bg-primary-soft/50 text-primary'
                          : 'border-border text-text-muted hover:border-border-strong hover:text-text',
                      )}
                    >
                      {suggestion}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}
          <Text as="p" tone="caption" className="text-text-faint">
            {t('reading.modelHint')}
          </Text>
        </div>
      ) : null}

      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}
    </form>
  )
}
