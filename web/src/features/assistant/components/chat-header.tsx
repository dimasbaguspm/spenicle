import { Link } from '@tanstack/react-router'
import { PanelLeft, PanelLeftClose, Settings2, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { AssistantStatus } from '../api'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'

export function ChatHeader({
  status,
  sidebarOpen,
  onToggleSidebar,
}: {
  status: AssistantStatus | undefined
  sidebarOpen: boolean
  onToggleSidebar: () => void
}) {
  const { t } = useTranslation()
  const active = status?.providers.find((provider) => provider.active)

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

      <Link to="/manage/integrations" className={buttonStyles({ tone: 'quiet', size: 'sm' })}>
        <Settings2 className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
        {active?.label ?? t('assistant.setUpChat')}
      </Link>
    </header>
  )
}
