import { MessageSquarePlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { AssistantConversationSummary } from '../api'
import { Button } from '@/shared/ui/primitives/button'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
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
    <Panel>
      <PanelBody gap="3">
        <PanelHead
          eyebrow={t('assistant.conversations')}
          action={
            <Button tone="quiet" size="sm" leadingIcon={MessageSquarePlus} onClick={onNew}>
              {t('assistant.newChat')}
            </Button>
          }
        />
        {summaries.length === 0 ? (
          <Text as="p" tone="caption" className="text-text-faint">
            {t('assistant.noConversations')}
          </Text>
        ) : (
          <ul className="space-y-1">
            {summaries.map((summary) => (
              <li key={summary.ref}>
                <button
                  type="button"
                  className={
                    summary.ref === selectedRef
                      ? 'text-accent block w-full truncate rounded px-2 py-1.5 text-left text-sm'
                      : 'text-text-muted hover:text-text block w-full truncate rounded px-2 py-1.5 text-left text-sm'
                  }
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
      </PanelBody>
    </Panel>
  )
}
