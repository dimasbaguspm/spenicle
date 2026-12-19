import { useTranslation } from 'react-i18next'

import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { reportStatus } from '@/shared/lib/status'
import type { ExtractionProviderInfo } from '@/shared/api/types'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { ExtractionProviderCard } from '../components/extraction-provider-card'
import { useExtraction, useSaveExtraction } from '../queries'
import { useReadingCopy } from '../copy'

/** Receipt reading: each provider card has a switch; setup/credentials live in a dialog. */
export function ReadingPage() {
  const { t } = useTranslation()
  const copy = useReadingCopy()
  const apiError = useOptionalApiError()
  const config = useExtraction()
  const toggle = useSaveExtraction()

  const providers = config.data?.providers ?? []
  const activeProvider = providers.find((provider) => provider.id === (config.data?.active ?? ''))

  const toggleProvider = (provider: ExtractionProviderInfo, on: boolean) => {
    toggle.mutate(on ? { provider: provider.id } : { provider: provider.id, active: false }, {
      onSuccess: () => {
        reportStatus({
          tone: 'done',
          message: t(on ? 'reading.activeToast' : 'reading.inactiveToast', {
            provider: provider.label,
          }),
        })
      },
    })
  }

  const loadError = apiError(config.error)
  const toggleError = apiError(toggle.error)
  const busy = toggle.isPending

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
                {t(activeProvider === undefined ? 'reading.cardOffBody' : 'reading.cardOnBody', {
                  provider: activeProvider?.label ?? '',
                })}
              </Text>
            </div>
            <span
              className={
                activeProvider === undefined
                  ? 'border-border bg-surface-sunken text-text-muted shrink-0 rounded-full border px-2.5 py-1 font-mono text-[0.625rem] tracking-[0.14em] uppercase'
                  : 'border-accent/50 bg-accent/10 text-accent shrink-0 rounded-full border px-2.5 py-1 font-mono text-[0.625rem] tracking-[0.14em] uppercase'
              }
            >
              {t(activeProvider === undefined ? 'reading.statusOff' : 'reading.statusOn')}
            </span>
          </div>

          <div className="space-y-2">
            <Text as="h3" tone="title" className="text-base">
              {t('reading.providerLabel')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('reading.providerHint')}
            </Text>
            {toggleError === undefined ? null : (
              <Text as="p" tone="caption" className="text-danger" role="alert">
                {toggleError}
              </Text>
            )}

            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              {providers.map((provider) => (
                <ExtractionProviderCard
                  key={provider.id}
                  provider={provider}
                  busy={busy}
                  onToggle={toggleProvider}
                />
              ))}
            </div>
          </div>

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
