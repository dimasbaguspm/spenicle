import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import type { AssistantStatus } from '../api'
import { buttonStyles } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'

export function ProviderBar({
  status,
  busy,
  error,
  onProvider,
}: {
  status: AssistantStatus
  busy: boolean
  error: string | undefined
  onProvider: (provider: string) => void
}) {
  const { t } = useTranslation()
  const saved = status.providers.filter((provider) => provider.saved)
  const options = [
    { label: t('assistant.providerOff'), value: '' },
    ...saved.map((provider) => ({
      label:
        provider.model === undefined ? provider.label : `${provider.label} · ${provider.model}`,
      value: provider.id,
    })),
  ]

  return (
    <Panel>
      <PanelBody gap="3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-56 flex-1 space-y-1">
            <Field label={t('assistant.provider')}>
              <SelectInput
                value={status.provider ?? ''}
                options={options}
                placeholder={t('assistant.providerOff')}
                onChange={(value) => {
                  onProvider(value)
                }}
                aria-label={t('assistant.provider')}
              />
            </Field>
            <Text as="p" tone="caption" className="text-text-faint">
              {saved.length === 0 ? t('assistant.providerNone') : t('assistant.providerHint')}
            </Text>
          </div>
          <Link to="/manage/reading" className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
            {t('assistant.openReading')}
          </Link>
        </div>
        {error === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {error}
          </Text>
        )}
        {busy ? (
          <Text as="p" tone="caption" className="text-text-faint">
            {t('assistant.saving')}
          </Text>
        ) : null}
      </PanelBody>
    </Panel>
  )
}
