import { LoaderCircle, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { AssistantMessage } from '../api'

export function MessageList({
  messages,
  sending,
}: {
  messages: AssistantMessage[]
  sending: boolean
}) {
  const { t } = useTranslation()

  return (
    <ol className="flex flex-col gap-5" aria-live="polite" aria-label={t('assistant.chat')}>
      {messages.map((message) =>
        message.role === 'user' ? (
          <li key={message.ref} className="flex justify-end">
            <div className="bg-primary-soft/60 border-primary/20 max-w-[85%] rounded-2xl rounded-br-md border px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap">
              <span className="sr-only">{t('assistant.you')}: </span>
              {message.content}
            </div>
          </li>
        ) : (
          <li key={message.ref} className="flex items-start gap-2.5">
            <span
              className="border-accent/30 bg-accent/10 text-accent mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border"
              aria-hidden="true"
            >
              <Sparkles className="size-3.5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1 text-sm leading-relaxed break-words whitespace-pre-wrap">
              <span className="sr-only">{t('assistant.assistant')}: </span>
              {message.content}
            </div>
          </li>
        ),
      )}

      {sending ? (
        <li className="flex items-center gap-2.5">
          <span
            className="border-accent/30 bg-accent/10 text-accent flex size-7 shrink-0 items-center justify-center rounded-full border"
            aria-hidden="true"
          >
            <LoaderCircle className="size-3.5 animate-spin" strokeWidth={1.75} />
          </span>
          <span className="text-text-muted text-sm">{t('assistant.thinking')}</span>
        </li>
      ) : null}
    </ol>
  )
}
