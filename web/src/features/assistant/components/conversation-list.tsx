import { MessageSquarePlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { AssistantConversationSummary } from '../api'
import { Button } from '@/shared/ui/primitives/button'
import { Text } from '@/shared/ui/primitives/text'

export function ConversationList({
  summaries,
  selectedRef,
  onSelect,
  onNew,
}: {
  summaries: AssistantConversationSummary[]
  selectedRef: string
  onSelect: (ref: string) => void
  onNew: () => void
}) {
  const { t } = useTranslation()

  return (
    <aside className="border-border/70 bg-surface-sunken/60 absolute inset-y-0 left-0 z-20 flex w-64 shrink-0 flex-col border-r md:static md:z-auto md:w-60">
      <div className="border-border/70 flex items-center justify-between gap-2 border-b px-3 py-2.5">
        <Text as="span" tone="caption" className="text-text-muted">
          {t('assistant.conversations')}
        </Text>
        <Button
          tone="quiet"
          size="sm"
          leadingIcon={MessageSquarePlus}
          aria-label={t('assistant.newChat')}
          onClick={onNew}
        >
          <span className="sr-only">{t('assistant.newChat')}</span>
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {summaries.length === 0 ? (
          <Text as="p" tone="caption" className="text-text-faint px-2 py-1.5">
            {t('assistant.noConversations')}
          </Text>
        ) : (
          <ul className="space-y-0.5">
            {summaries.map((summary) => (
              <li key={summary.ref}>
                <button
                  type="button"
                  className={
                    summary.ref === selectedRef
                      ? 'bg-primary-soft/60 text-text block w-full truncate rounded-lg px-2.5 py-2 text-left text-sm'
                      : 'text-text-muted hover:bg-surface-raised hover:text-text block w-full truncate rounded-lg px-2.5 py-2 text-left text-sm transition-colors'
                  }
                  aria-current={summary.ref === selectedRef ? 'true' : undefined}
                  onClick={() => {
                    onSelect(summary.ref)
                  }}
                >
                  {summary.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  )
}
