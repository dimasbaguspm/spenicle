import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { List, ListItem } from '@/shared/ui/primitives/list'
import type { Session } from '@/shared/api/types'
import { deeplink } from '@/shared/lib/deeplink'

import { sessionRow } from '../../model/session/row'

/**
 * Every device that holds a session, newest first. A revoked device keeps its row: the journal is
 * the record, and a ticked-off line is what tells a reader the phone was signed out on purpose.
 */
export function SessionList({
  sessions,
  onRevoke,
  pending,
}: {
  sessions: readonly Session[]
  onRevoke: (ref: string) => void
  pending: boolean
}) {
  const { t } = useTranslation()
  return (
    <List variant="divided">
      {sessions.map((session) => {
        const row = sessionRow(session, t)

        return (
          <ListItem
            key={row.ref}
            className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-6"
          >
            <span className="min-w-0 space-y-0.5">
              <Link
                {...deeplink.accessSession(row.ref)}
                className="text-text hover:text-accent block truncate text-sm transition-colors"
              >
                {row.device}
              </Link>
              <span className="text-text-faint block text-[0.6875rem]">
                {row.isRevoked
                  ? t('access.sessionsPage.rowSignedOut', { date: row.opened })
                  : t('access.sessionsPage.rowActive', {
                      used: row.lastUsed,
                      expires: row.expires,
                    })}
              </span>
            </span>
            {row.isRevoked ? (
              <span className="text-text-faint text-[0.6875rem] tracking-[0.12em] uppercase">
                {t('access.tokensPage.revoked')}
              </span>
            ) : (
              <Button
                tone="quiet"
                size="sm"
                loading={pending}
                onClick={() => {
                  onRevoke(row.ref)
                }}
              >
                {t('credential.signDeviceOut')}
              </Button>
            )}
          </ListItem>
        )
      })}
    </List>
  )
}
