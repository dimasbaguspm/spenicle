import { Globe, KeyRound, ScanLine, Sparkles, Terminal, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/shared/lib/cn'
import type { ExtractionProviderInfo } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { SwitchInput } from '@/shared/ui/primitives/switch-input'
import { Text } from '@/shared/ui/primitives/text'
import { ExtractionProviderDialog } from './extraction-provider-dialog'

const providerIcons: Record<string, LucideIcon> = {
  snaptojson: ScanLine,
  openai: Sparkles,
  openrouter: Globe,
  opencode_go: Terminal,
}

const providerDescriptionKeys: Record<string, string> = {
  snaptojson: 'reading.providerDescSnapToJson',
  openai: 'reading.providerDescOpenAI',
  openrouter: 'reading.providerDescOpenRouter',
  opencode_go: 'reading.providerDescOpenCodeGo',
} as const

type ProviderDescriptionKey =
  | 'reading.providerDescSnapToJson'
  | 'reading.providerDescOpenAI'
  | 'reading.providerDescOpenRouter'
  | 'reading.providerDescOpenCodeGo'
  | 'reading.providerDescGeneric'

function descriptionKey(id: string): ProviderDescriptionKey {
  return (
    (providerDescriptionKeys[id] as ProviderDescriptionKey | undefined) ??
    'reading.providerDescGeneric'
  )
}

/** One provider card: switch it on, or open the key/model dialog to set it up. */
export function ExtractionProviderCard({
  provider,
  busy,
  onToggle,
}: {
  provider: ExtractionProviderInfo
  busy: boolean
  onToggle: (provider: ExtractionProviderInfo, on: boolean) => void
}) {
  const { t } = useTranslation()
  const Icon = providerIcons[provider.id] ?? Sparkles

  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-lg border p-3.5 transition-colors',
        provider.active
          ? 'border-primary bg-primary-soft/40'
          : 'border-border hover:border-border-strong',
      )}
    >
      <Icon
        className={cn(
          'mt-0.5 size-4 shrink-0',
          provider.active ? 'text-primary' : 'text-text-muted',
        )}
        aria-hidden="true"
        strokeWidth={1.75}
      />

      <div className="min-w-0 flex-1 space-y-1">
        <span className="flex flex-wrap items-center gap-2">
          <Text as="span" tone="body" className="font-medium">
            {provider.label}
          </Text>
          {provider.active ? (
            <span className="border-accent/50 bg-accent/10 text-accent rounded-full border px-2 py-0.5 font-mono text-[0.5625rem] tracking-[0.12em] uppercase">
              {t('reading.badgeActive')}
            </span>
          ) : provider.saved ? (
            <span className="border-border bg-surface-sunken text-text-muted rounded-full border px-2 py-0.5 font-mono text-[0.5625rem] tracking-[0.12em] uppercase">
              {t('reading.badgeSaved')}
            </span>
          ) : null}
        </span>
        <Text as="span" tone="caption" className="block text-text-faint">
          {t(descriptionKey(provider.id))}
        </Text>

        <ExtractionProviderDialog
          provider={provider}
          trigger={
            <Button
              tone="quiet"
              size="sm"
              leadingIcon={KeyRound}
              className="mt-1"
              aria-label={t(provider.saved ? 'reading.editKeyFor' : 'reading.setupKeyFor', {
                provider: provider.label,
              })}
            >
              {t(provider.saved ? 'reading.editKey' : 'reading.setupKey')}
            </Button>
          }
        />
      </div>

      <div className="shrink-0 pt-0.5">
        <SwitchInput
          checked={provider.active}
          disabled={!provider.saved || busy}
          label={t('reading.toggleProvider', { provider: provider.label })}
          hideLabel
          onCheckedChange={(on) => {
            onToggle(provider, on)
          }}
        />
      </div>
    </div>
  )
}
