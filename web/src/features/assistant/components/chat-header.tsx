import { MessageSquarePlus, PanelLeft, PanelLeftClose, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { AssistantStatus } from '../api'
import { Button } from '@/shared/ui/primitives/button'
import { SelectInput } from '@/shared/ui/primitives/select-input'

export function ChatHeader({
  status,
  sidebarOpen,
  onToggleSidebar,
  onConfigure,
  onNewChat,
}: {
  status: AssistantStatus | undefined
  sidebarOpen: boolean
  onToggleSidebar: () => void
  onConfigure: (provider: string) => void
  onNewChat: () => void
}) {
  const { t } = useTranslation()
  const savedProviders = (status?.providers ?? []).filter((provider) => provider.saved)
  const providerOptions = [
    { label: t('assistant.providerOff'), value: '' },
    ...savedProviders.map((provider) => ({
      label:
        provider.model === undefined ? provider.label : `${provider.label} · ${provider.model}`,
      value: provider.id,
    })),
  ]

  return (
    <header className="border-border/70 flex flex-wrap items-center gap-2 border-b px-3 py-2.5 sm:px-4">
      <Button
        tone="ghost"
        size="sm"
        className="size-9 shrink-0 px-0"
        leadingIcon={sidebarOpen ? PanelLeftClose : PanelLeft}
        aria-label={t(sidebarOpen ? 'assistant.hideConversations' : 'assistant.showConversations')}
        aria-expanded={sidebarOpen}
        onClick={onToggleSidebar}
      >
        <span className="sr-only">
          {t(sidebarOpen ? 'assistant.hideConversations' : 'assistant.showConversations')}
        </span>
      </Button>

      <div className="me-auto flex min-w-0 items-center gap-2">
        <span
          className="border-accent/30 bg-accent/10 text-accent flex size-8 shrink-0 items-center justify-center rounded-full border"
          aria-hidden="true"
        >
          <Sparkles className="size-4" strokeWidth={1.75} />
        </span>
        <h1 className="truncate text-base font-semibold tracking-tight">{t('assistant.title')}</h1>
      </div>

      <div className="w-32 sm:w-44">
        <SelectInput
          value={status?.provider ?? ''}
          options={providerOptions}
          placeholder={t('assistant.providerOff')}
          aria-label={t('assistant.provider')}
          onChange={onConfigure}
        />
      </div>

      <Button
        tone="ghost"
        size="sm"
        className="size-9 shrink-0 px-0"
        leadingIcon={MessageSquarePlus}
        aria-label={t('assistant.newChat')}
        onClick={onNewChat}
      >
        <span className="sr-only">{t('assistant.newChat')}</span>
      </Button>
    </header>
  )
}
