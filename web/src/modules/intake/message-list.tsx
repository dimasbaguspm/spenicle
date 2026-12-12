import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { List, ListItem } from '@/components/primitives/list'
import { Text } from '@/components/primitives/text'
import { deeplink } from '@/lib/deeplink'

import { messageRow, type MessageLike } from './row'
import { StatusChip } from './status-chip'

/**
 * The mailbox: one row per mail, the shape a phone and a desk both read. The subject is the link;
 * everything a mail can do to the instance lives on the row's own page.
 */
export function MessageList({ messages }: { messages: readonly MessageLike[] }) {
  const { t } = useTranslation()

  return (
    <List variant="divided">
      {messages.map((message) => {
        const row = messageRow(message, t)

        return (
          <ListItem key={row.ref}>
            <Link
              {...deeplink.message(row.ref)}
              className="hover:bg-surface-raised/60 focus-visible:ring-accent/40 block px-4 py-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none sm:px-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-text line-clamp-2 text-sm font-medium sm:truncate">
                    {row.subject}
                  </p>
                  <Text as="p" tone="caption" className="text-text-muted truncate">
                    {row.from}
                  </Text>
                  {row.snippet === '' ? null : (
                    <Text as="p" tone="caption" className="text-text-faint line-clamp-2">
                      {row.snippet}
                    </Text>
                  )}
                  {row.watch === '' ? null : (
                    <Text as="p" tone="caption" className="text-text-faint">
                      {t('message.viaWatch', { pattern: row.watch })}
                    </Text>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <StatusChip label={row.status.label} tone={row.status.tone} />
                  <span className="text-text-faint text-[0.6875rem] whitespace-nowrap">
                    {row.when}
                  </span>
                </div>
              </div>

              {row.status.note === '' ? null : (
                <p className="text-text-faint mt-2 text-[0.6875rem]">{row.status.note}</p>
              )}
            </Link>
          </ListItem>
        )
      })}
    </List>
  )
}
