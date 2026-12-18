import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { reportStatus } from '@/shared/lib/status'
import type { SnapToJSONPatch } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { Field } from '@/shared/ui/primitives/field'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { PasswordInput } from '@/shared/ui/primitives/password-input'
import { Text } from '@/shared/ui/primitives/text'
import { useClearSnapToJSON, useSaveSnapToJSON, useSnapToJSON } from '../queries'
import { useReadingCopy } from '../copy'

/** Receipt reading: the SnapToJSON key, saved without a restart. */
export function ReadingPage() {
  const { t } = useTranslation()
  const copy = useReadingCopy()
  const apiError = useOptionalApiError()
  const config = useSnapToJSON()
  const save = useSaveSnapToJSON()
  const clear = useClearSnapToJSON()

  const [apiKey, setApiKey] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const enabled = config.data?.enabled === true
  const canSave = !save.isPending && !config.isPending && apiKey.trim() !== ''

  const submit = () => {
    const body: SnapToJSONPatch = { api_key: apiKey.trim() }

    save.mutate(body, {
      onSuccess: () => {
        setApiKey('')
        reportStatus({ tone: 'done', message: t('reading.savedToast') })
      },
    })
  }

  const remove = () => {
    clear.mutate(undefined, {
      onSuccess: () => {
        setConfirmOpen(false)
        setApiKey('')
        reportStatus({ tone: 'done', message: t('reading.removedToast') })
      },
    })
  }

  const loadError = apiError(config.error)
  const mutationError = apiError(save.error) ?? apiError(clear.error)

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {config.isPending ? (
        <Panel pad="md">
          <Text as="p" tone="muted">
            {t('reading.loading')}
          </Text>
        </Panel>
      ) : loadError === undefined ? (
        <Panel pad="md" gap="5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <Text as="h2" tone="title" className="text-xl">
                {t('reading.cardTitle')}
              </Text>
              <Text as="p" tone="muted" className="max-w-prose leading-relaxed">
                {t(enabled ? 'reading.cardOnBody' : 'reading.cardOffBody')}
              </Text>
            </div>
            <span
              className={
                enabled
                  ? 'border-accent/50 bg-accent/10 text-accent shrink-0 rounded-full border px-2.5 py-1 font-mono text-[0.625rem] tracking-[0.14em] uppercase'
                  : 'border-border bg-surface-sunken text-text-muted shrink-0 rounded-full border px-2.5 py-1 font-mono text-[0.625rem] tracking-[0.14em] uppercase'
              }
            >
              {t(enabled ? 'reading.statusOn' : 'reading.statusOff')}
            </span>
          </div>

          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
          >
            <div className="space-y-1.5">
              <Field label={t('reading.apiKey')}>
                <PasswordInput
                  name="snaptojson-api-key"
                  autoComplete="off"
                  value={apiKey}
                  placeholder={t(
                    enabled ? 'reading.apiKeyReplacePlaceholder' : 'reading.apiKeyPlaceholder',
                  )}
                  aria-label={t('reading.apiKey')}
                  onChange={(event) => {
                    setApiKey(event.target.value)
                  }}
                />
              </Field>
              <Text as="p" tone="caption" className="text-text-faint">
                {t(enabled ? 'reading.apiKeySavedHint' : 'reading.apiKeyHint')}
              </Text>
            </div>

            {mutationError === undefined ? null : (
              <Text as="p" tone="caption" className="text-danger" role="alert">
                {mutationError}
              </Text>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm" loading={save.isPending} disabled={!canSave}>
                {t('reading.save')}
              </Button>

              {enabled ? (
                <Dialog
                  open={confirmOpen}
                  onOpenChange={setConfirmOpen}
                  title={t('reading.removeTitle')}
                  description={t('reading.removeBody')}
                  trigger={
                    <Button tone="danger" size="sm" disabled={clear.isPending}>
                      {t('reading.remove')}
                    </Button>
                  }
                  footer={
                    <>
                      <Button
                        tone="quiet"
                        size="sm"
                        onClick={() => {
                          setConfirmOpen(false)
                        }}
                      >
                        {t('common.cancel')}
                      </Button>
                      <Button tone="danger" size="sm" loading={clear.isPending} onClick={remove}>
                        {t('reading.removeConfirm')}
                      </Button>
                    </>
                  }
                >
                  <Text as="p" tone="muted" className="leading-relaxed">
                    {t('reading.removeNote')}
                  </Text>
                </Dialog>
              ) : null}
            </div>
          </form>

          <Text as="p" tone="caption" className="text-text-faint">
            {t('reading.applyNote')}
          </Text>
        </Panel>
      ) : (
        <Panel pad="md">
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {loadError}
          </Text>
        </Panel>
      )}
    </div>
  )
}
