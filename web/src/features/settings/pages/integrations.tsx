import { Globe, KeyRound, ScanLine, Sparkles, Terminal } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { cn } from '@/shared/lib/cn'
import { reportStatus } from '@/shared/lib/status'
import type { IntegrationProviderInfo, IntegrationsPatch } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { IntegrationProviderDialog } from '../components/integration-provider-dialog'
import { useIntegrationsCopy } from '../copy'
import { useIntegrations, usePatchIntegrations } from '../queries'

const providerIcons = {
  snaptojson: ScanLine,
  openai: Sparkles,
  openrouter: Globe,
  opencode_go: Terminal,
} as const

export function IntegrationsPage() {
  const { t } = useTranslation()
  const copy = useIntegrationsCopy()
  const apiError = useOptionalApiError()
  const config = useIntegrations()
  const patch = usePatchIntegrations()

  const providers = config.data?.providers ?? []
  const saved = providers.filter((provider) => provider.saved)
  const savedCompat = saved.filter((provider) => provider.kind === 'openai_compatible')
  const reading = config.data?.receipt_reading
  const chat = config.data?.ai_chat

  const selectOptions = (items: IntegrationProviderInfo[]) => [
    { label: t('integrations.off'), value: '' },
    ...items.map((provider) => ({ label: provider.label, value: provider.id })),
  ]

  const change = (body: IntegrationsPatch, message: string) => {
    patch.mutate(body, {
      onSuccess: () => {
        reportStatus({ tone: 'done', message })
      },
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {config.isPending ? (
        <Panel pad="md">
          <Text as="p" tone="muted">
            {t('common.loading')}
          </Text>
        </Panel>
      ) : config.error !== null ? (
        <Panel pad="md">
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {apiError(config.error)}
          </Text>
        </Panel>
      ) : (
        <>
          {patch.error === null ? null : (
            <Panel pad="md">
              <Text as="p" tone="caption" className="text-danger" role="alert">
                {apiError(patch.error)}
              </Text>
            </Panel>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Panel>
              <PanelBody gap="3">
                <div className="flex items-start gap-3">
                  <span
                    className="border-accent/30 bg-accent/10 text-accent flex size-9 shrink-0 items-center justify-center rounded-lg border"
                    aria-hidden="true"
                  >
                    <ScanLine className="size-4" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <Text as="h2" tone="title" className="text-lg">
                      {t('integrations.readingTitle')}
                    </Text>
                    <Text as="p" tone="caption" className="text-text-muted">
                      {t('integrations.readingBody')}
                    </Text>
                  </div>
                </div>
                <SelectInput
                  value={reading?.provider ?? ''}
                  options={selectOptions(saved)}
                  placeholder={t('integrations.off')}
                  aria-label={t('integrations.readingProvider')}
                  onChange={(next) => {
                    change(
                      { receipt_reading: next },
                      next === ''
                        ? t('integrations.readingOffToast')
                        : t('integrations.readingSelectedToast'),
                    )
                  }}
                />
                {saved.length === 0 ? (
                  <Text as="p" tone="caption" className="text-text-faint">
                    {t('integrations.noSavedProviders')}
                  </Text>
                ) : null}
              </PanelBody>
            </Panel>

            <Panel>
              <PanelBody gap="3">
                <div className="flex items-start gap-3">
                  <span
                    className="border-accent/30 bg-accent/10 text-accent flex size-9 shrink-0 items-center justify-center rounded-lg border"
                    aria-hidden="true"
                  >
                    <Sparkles className="size-4" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <Text as="h2" tone="title" className="text-lg">
                      {t('integrations.chatTitle')}
                    </Text>
                    <Text as="p" tone="caption" className="text-text-muted">
                      {t('integrations.chatBody')}
                    </Text>
                  </div>
                </div>
                <SelectInput
                  value={chat?.provider ?? ''}
                  options={selectOptions(savedCompat)}
                  placeholder={t('integrations.off')}
                  aria-label={t('integrations.chatProvider')}
                  onChange={(next) => {
                    change(
                      { ai_chat: next },
                      next === ''
                        ? t('integrations.chatOffToast')
                        : t('integrations.chatSelectedToast'),
                    )
                  }}
                />
                {savedCompat.length === 0 ? (
                  <Text as="p" tone="caption" className="text-text-faint">
                    {t('integrations.noSavedChatProviders')}
                  </Text>
                ) : null}
              </PanelBody>
            </Panel>
          </div>

          <Panel>
            <PanelBody gap="3">
              <PanelHead
                title={t('integrations.providersTitle')}
                action={
                  <span className="text-text-faint font-mono text-[0.625rem] tracking-[0.12em] uppercase">
                    {t('integrations.providerCount', { count: saved.length })}
                  </span>
                }
              />
              <Text as="p" tone="caption" className="text-text-muted">
                {t('integrations.providersHint')}
              </Text>

              <ul className="divide-border divide-y">
                {providers.map((provider) => {
                  const Icon = providerIcons[provider.id as keyof typeof providerIcons] ?? Sparkles
                  const usesReading = provider.used_by.includes('receipt_reading')
                  const usesChat = provider.used_by.includes('ai_chat')

                  return (
                    <li
                      key={provider.id}
                      className="flex flex-wrap items-center gap-3 py-3.5 first:pt-0 last:pb-0"
                    >
                      <span
                        className={cn(
                          'border-border bg-surface-sunken flex size-9 shrink-0 items-center justify-center rounded-lg border',
                          provider.saved ? 'text-accent' : 'text-text-muted',
                        )}
                        aria-hidden="true"
                      >
                        <Icon className="size-4" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Text as="span" tone="body" className="font-medium">
                            {provider.label}
                          </Text>
                          {provider.saved ? (
                            <span className="border-border bg-surface-sunken text-text-muted rounded-full border px-2 py-0.5 font-mono text-[0.5625rem] tracking-[0.12em] uppercase">
                              {t('integrations.badgeSaved')}
                            </span>
                          ) : null}
                          {usesReading ? (
                            <span className="border-accent/50 bg-accent/10 text-accent rounded-full border px-2 py-0.5 font-mono text-[0.5625rem] tracking-[0.12em] uppercase">
                              {t('integrations.usedReading')}
                            </span>
                          ) : null}
                          {usesChat ? (
                            <span className="border-accent/50 bg-accent/10 text-accent rounded-full border px-2 py-0.5 font-mono text-[0.5625rem] tracking-[0.12em] uppercase">
                              {t('integrations.usedChat')}
                            </span>
                          ) : null}
                        </div>
                        <Text as="p" tone="caption" className="text-text-faint">
                          {provider.saved
                            ? provider.kind === 'snaptojson'
                              ? t('integrations.schemaSaved', { schema: provider.schema_id ?? '—' })
                              : t('integrations.modelSaved', { model: provider.model ?? '—' })
                            : t('integrations.noKey')}
                        </Text>
                      </div>
                      <IntegrationProviderDialog
                        provider={provider}
                        trigger={
                          <Button
                            tone="quiet"
                            size="sm"
                            leadingIcon={KeyRound}
                            aria-label={t(
                              provider.saved ? 'reading.editKeyFor' : 'reading.setupKeyFor',
                              { provider: provider.label },
                            )}
                          >
                            {t(provider.saved ? 'reading.editKey' : 'reading.setupKey')}
                          </Button>
                        }
                      />
                    </li>
                  )
                })}
              </ul>
            </PanelBody>
          </Panel>
        </>
      )}
    </div>
  )
}
