import { useMemo, useState } from 'react'
import { useApiError } from '@/shared/hooks/use-api-error'
import { Search } from 'lucide-react'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { useTranslation } from 'react-i18next'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { useRevokeSession, useSessions } from '../queries'
import { SessionList } from '../components/session/session-list'
import { sessionMatches, sessionRow } from '../model/session/row'
import { useSessionsCopy } from '../copy'

type StateKey =
  | 'access.sessionsPage.all'
  | 'access.sessionsPage.signedIn'
  | 'access.sessionsPage.signedOut'

const states: readonly { key: StateKey; value: string }[] = [
  { key: 'access.sessionsPage.all', value: '' },
  { key: 'access.sessionsPage.signedIn', value: 'signed-in' },
  { key: 'access.sessionsPage.signedOut', value: 'signed-out' },
]

/**
 * Where this instance is signed in. The credential is an HttpOnly cookie this browser cannot read,
 * so the list is the server's answer: one row per device, revoked ones kept as evidence.
 *
 * Two things make this a screen instead of a dump: it says which devices still open the instance
 * before you sign the phone out, and a search that reads the derived device name ("android",
 * "chrome") finds the row a user agent would hide.
 */
export function AccessSessionsPage() {
  const apiError = useApiError()
  const { t } = useTranslation()
  const copy = useSessionsCopy()
  const [state, setState] = useState('')
  const [search, setSearch] = useState('')
  const sessions = useSessions()
  const revoke = useRevokeSession()

  const rows = useMemo(
    () => (sessions.data ?? []).map((session) => ({ session, row: sessionRow(session, t) })),
    [sessions.data, t],
  )

  const shown = useMemo(
    () =>
      rows.filter(({ row }) => {
        if (state === 'signed-in' && row.isRevoked) {
          return false
        }

        if (state === 'signed-out' && !row.isRevoked) {
          return false
        }

        return sessionMatches(row, search)
      }),
    [rows, search, state],
  )

  const open = rows.filter(({ row }) => !row.isRevoked).length
  const narrowed = search.trim() !== '' || state !== ''

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <div className="space-y-3">
        <div className="relative">
          <Search
            className="text-text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
            strokeWidth={1.75}
          />
          <TextInput
            value={search}
            placeholder={t('access.sessionsPage.searchPlaceholder')}
            aria-label={t('access.sessionsPage.searchLabel')}
            className="pl-9"
            onChange={(event) => {
              setSearch(event.target.value)
            }}
          />
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-64">
            <SelectInput
              value={state}
              options={states.map((row) => ({ value: row.value, label: t(row.key) }))}
              placeholder={t('access.sessionsPage.everyDevice')}
              aria-label={t('access.sessionsPage.whichDevices')}
              onChange={(next) => {
                setState(next)
              }}
            />
          </div>
          <Text as="p" tone="caption" className="text-text-faint">
            {narrowed
              ? t('access.sessionsPage.summaryNarrowed', {
                  shown: shown.length,
                  total: rows.length,
                })
              : t('access.sessionsPage.summaryOpen', { count: rows.length, open })}
          </Text>
        </div>
      </div>

      <Panel>
        {shown.length === 0 ? (
          <Text as="p" tone="muted" className="p-5 sm:p-6">
            {sessions.isPending
              ? t('access.sessionsPage.reading')
              : narrowed
                ? t('access.sessionsPage.noMatch')
                : t('access.sessionsPage.noneSignedIn')}
          </Text>
        ) : (
          <SessionList
            sessions={shown.map(({ session }) => session)}
            pending={revoke.isPending}
            onRevoke={(ref) => {
              revoke.mutate(ref)
            }}
          />
        )}
      </Panel>

      {sessions.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(sessions.error)}
        </Text>
      )}
      {revoke.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(revoke.error)}
        </Text>
      )}
    </div>
  )
}
