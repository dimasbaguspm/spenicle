import { useTranslation } from 'react-i18next'

import type { AssistantMessage } from '../api'
import { Text } from '@/shared/ui/primitives/text'

export function MessageList({ messages }: { messages: AssistantMessage[] }) {
  const { t } = useTranslation()

  if (messages.length === 0) {
    return (
      <Text as="p" tone="muted">
        {t('assistant.empty')}
      </Text>
    )
  }

  return (
    <ol className="space-y-3">
      {messages.map((message) => (
        <li
          key={message.ref}
          className={
            message.role === 'user'
              ? 'bg-primary-soft/40 rounded-lg p-3 text-sm'
              : 'bg-surface-sunken rounded-lg p-3 text-sm'
          }
        >
          <Text as="span" tone="caption" className="text-text-faint block">
            {t(message.role === 'user' ? 'assistant.you' : 'assistant.assistant')}
          </Text>
          <span className="whitespace-pre-wrap">{message.content}</span>
        </li>
      ))}
    </ol>
  )
}
