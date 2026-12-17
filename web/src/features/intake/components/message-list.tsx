import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useDesktop } from '@/shared/ui/primitives/breakpoint'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'

import { messageRow, type MessageLike } from '../model/row'
import type { MessageSearch } from '../model/message-filters'
import { SenderAvatar } from './sender-avatar'
import { StatusChip } from './status-chip'

/**
 * The mailbox: one row per mail, compact enough for a desk split pane and a phone alike. The
 * subject is the link; everything a mail can do to the instance lives in the reader beside it.
 */
export function MessageList({
  messages,
  selectedRef,
  search,
}: {
  messages: readonly MessageLike[]
  selectedRef?: string | undefined
  search: MessageSearch
}) {
  const { t } = useTranslation()
  const desktop = useDesktop()

  return (
    <List variant="divided">
      {messages.map((message) => {
        const row = messageRow(message, t)
        const selected = row.ref === selectedRef

        return (
          <ListItem key={row.ref}>
            <Link
              {...deeplink.message(row.ref)}
              search={search}
              resetScroll={!desktop}
              aria-current={selected ? 'page' : undefined}
              className={cn(
                'focus-visible:ring-accent/40 block border-l-2 px-4 py-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset',
                selected
                  ? 'border-accent bg-accent/10'
                  : 'hover:bg-surface-raised/60 border-transparent',
              )}
            >
              <div className="flex gap-3">
                <SenderAvatar name={row.fromName} address={row.fromAddress} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-text truncate text-sm font-medium">{row.fromName}</p>
                    <span className="text-text-faint shrink-0 font-mono text-[0.6875rem] whitespace-nowrap">
                      {row.when}
                    </span>
                  </div>

                  <p className="text-text mt-0.5 truncate text-[0.8125rem]">{row.subject}</p>

                  {row.snippet === '' ? null : (
                    <Text as="p" tone="caption" className="text-text-muted mt-0.5 line-clamp-2">
                      {row.snippet}
                    </Text>
                  )}

                  <div className="mt-2 flex items-center gap-2">
                    <StatusChip label={row.status.label} tone={row.status.tone} />
                    {row.watch === '' ? null : (
                      <span className="text-text-faint truncate font-mono text-[0.625rem]">
                        {t('message.viaWatch', { pattern: row.watch })}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </Link>
          </ListItem>
        )
      })}
    </List>
  )
}
