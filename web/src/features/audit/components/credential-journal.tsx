import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { useActivity } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { ActivityList } from './activity-list'
import { activityRow } from '../model/activity'

/**
 * What one credential wrote. The journal records the actor on every state change — a token's ref for
 * a bearer request, a session's ref for the cookie — so this is a filter over the same table the
 * settings journal reads, not a second log.
 *
 * One honest limit, said on the screen: usage stamps are not journaled (a token's `last_used_at` and
 * a session's sliding expiry are the documented exceptions), so a credential that only read leaves
 * nothing here, and a page view is not an activity.
 */
export function CredentialJournal({
  actorRef,
  empty,
  renderError,
  reading,
}: {
  actorRef: string
  empty: string
  /** the failure, rendered by the caller: a module owns its entity and never reads the catalog */
  renderError: (error: unknown) => string | undefined
  reading: string
}) {
  const { t } = useTranslation()
  const activity = useActivity({ limit: 100, actor_ref: actorRef })
  const meta = useMeta()

  const rows = useMemo(
    () => (activity.data?.audit ?? []).map((row) => activityRow(row, meta.data?.accounts ?? [], t)),
    [activity.data, meta.data, t],
  )

  return (
    <Panel>
      {activity.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger px-5 pt-5" role="alert">
          {renderError(activity.error)}
        </Text>
      )}

      {rows.length === 0 ? (
        <Text as="p" tone="muted" className="p-5 sm:p-6">
          {activity.isPending ? reading : empty}
        </Text>
      ) : (
        <ActivityList rows={rows} />
      )}
    </Panel>
  )
}
