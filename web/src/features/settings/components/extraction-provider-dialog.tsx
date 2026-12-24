import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { reportStatus } from '@/shared/lib/status'
import type { ExtractionPatch, ExtractionProviderInfo } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { Text } from '@/shared/ui/primitives/text'
import { useClearExtraction, useSaveExtraction } from '../queries'
import { ExtractionProviderForm } from './extraction-provider-form'

/** Credentials dialog: set up or replace one provider's key and model, or remove its key. */
export function ExtractionProviderDialog({
  provider,
  trigger,
}: {
  provider: ExtractionProviderInfo
  trigger: ReactNode
}) {
  const { t } = useTranslation()
  const apiError = useOptionalApiError()
  const save = useSaveExtraction()
  const clear = useClearExtraction()

  const [open, setOpen] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [schemaId, setSchemaId] = useState('')
  const [model, setModel] = useState('')
  const [modelTouched, setModelTouched] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)

  const needsModel = provider.kind === 'openai_compatible'
  const needsSchema = provider.kind === 'snaptojson'
  const savedModel = provider.model ?? provider.models[0] ?? ''
  const effectiveModel = model !== '' ? model : savedModel
  const savedSchema = provider.schema_id ?? ''
  const effectiveSchema = schemaId.trim()
  const keyFilled = apiKey.trim() !== ''
  const schemaChanged = needsSchema && effectiveSchema !== savedSchema
  const schemaMissing = needsSchema && effectiveSchema === ''
  const edits =
    keyFilled || schemaChanged || (needsModel && modelTouched && effectiveModel !== savedModel)
  const canSave =
    !save.isPending &&
    (provider.saved || keyFilled) &&
    !schemaMissing &&
    (!needsModel || effectiveModel.trim() !== '') &&
    (edits || !provider.saved || !provider.active)

  const saveLabel = !provider.saved
    ? t('reading.saveNew')
    : edits || provider.active
      ? t('reading.saveChanges')
      : t('reading.useProvider')

  const reset = () => {
    setApiKey('')
    setSchemaId(provider.schema_id ?? '')
    setModel('')
    setModelTouched(false)
    setConfirmRemove(false)
  }

  const changeOpen = (next: boolean) => {
    if (next) {
      reset()
    }
    setOpen(next)
  }

  const submit = () => {
    const body: ExtractionPatch = { provider: provider.id }
    if (keyFilled) {
      body.api_key = apiKey.trim()
    }
    if (schemaChanged) {
      body.schema_id = effectiveSchema
    }
    if (needsModel) {
      body.model = effectiveModel.trim()
    }

    save.mutate(body, {
      onSuccess: () => {
        reset()
        setOpen(false)
        reportStatus({ tone: 'done', message: t('reading.savedToast') })
      },
    })
  }

  const remove = () => {
    clear.mutate(provider.id, {
      onSuccess: () => {
        reset()
        setOpen(false)
        reportStatus({ tone: 'done', message: t('reading.removedToast') })
      },
    })
  }

  const formId = `extraction-form-${provider.id}`
  const error = apiError(save.error) ?? apiError(clear.error)
  const title = confirmRemove
    ? t('reading.removeTitle', { provider: provider.label })
    : provider.saved
      ? t('reading.editTitle', { provider: provider.label })
      : t('reading.setupTitle', { provider: provider.label })
  const description = confirmRemove
    ? t('reading.removeBody')
    : provider.saved
      ? t('reading.configureSaved', { provider: provider.label })
      : t('reading.configureNew', { provider: provider.label })

  return (
    <Dialog
      open={open}
      onOpenChange={changeOpen}
      title={title}
      description={description}
      trigger={trigger}
      footer={
        confirmRemove ? (
          <>
            <Button
              tone="quiet"
              size="sm"
              onClick={() => {
                setConfirmRemove(false)
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button tone="danger" size="sm" loading={clear.isPending} onClick={remove}>
              {t('reading.removeConfirm')}
            </Button>
          </>
        ) : (
          <>
            {provider.saved ? (
              <Button
                tone="danger"
                size="sm"
                disabled={clear.isPending || save.isPending}
                onClick={() => {
                  setConfirmRemove(true)
                }}
              >
                {t('reading.remove')}
              </Button>
            ) : null}
            <Button
              type="submit"
              form={formId}
              size="sm"
              loading={save.isPending}
              disabled={!canSave}
            >
              {saveLabel}
            </Button>
          </>
        )
      }
    >
      {confirmRemove ? (
        <div className="space-y-3">
          <Text as="p" tone="muted" className="leading-relaxed">
            {t('reading.removeNote')}
          </Text>
          {error === undefined ? null : (
            <Text as="p" tone="caption" className="text-danger" role="alert">
              {error}
            </Text>
          )}
        </div>
      ) : (
        <ExtractionProviderForm
          formId={formId}
          provider={provider}
          apiKey={apiKey}
          schemaId={schemaId}
          effectiveModel={effectiveModel}
          needsModel={needsModel}
          needsSchema={needsSchema}
          error={error}
          onApiKey={setApiKey}
          onSchemaId={setSchemaId}
          onModel={(next) => {
            setModel(next)
            setModelTouched(true)
          }}
          onSubmit={submit}
        />
      )}
    </Dialog>
  )
}
