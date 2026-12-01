import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'

import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody } from '@/components/primitives/panel'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { useActivity } from '@/hooks/queries/use-audit'
import { useMeta } from '@/hooks/queries/use-meta'
import { ActivityList, activityCopy, activityMatches, activityRow } from '@/modules'

const kinds = [
  { label: 'Everything', value: '' },
  { label: 'Entries', value: 'ledger_entry' },
  { label: 'Accounts', value: 'account' },
  { label: 'Payees', value: 'payee' },
  { label: 'Rules', value: 'categorization_rule' },
  { label: 'Recurring', value: 'recurring_rule' },
  { label: 'Tokens', value: 'api_token' },
  { label: 'Settings', value: 'setting' },
]

const actions = [
  { label: 'Any action', value: '' },
  { label: 'Logged', value: 'create' },
  { label: 'Edited', value: 'update' },
  { label: 'Reversed', value: 'reverse' },
  { label: 'Approved', value: 'approve' },
  { label: 'Rejected', value: 'reject' },
  { label: 'Revoked', value: 'revoke' },
  { label: 'Reconciled', value: 'reconcile' },
  { label: 'Unreconciled', value: 'unreconcile' },
]

const actors = [
  { label: 'Anyone', value: '' },
  { label: 'You', value: 'user' },
  { label: 'The worker', value: 'worker' },
]

/** What one read of the journal holds, so the screen can say when a search is looking at a window. */
const windowSize = 200

/**
 * One journal for the whole instance: the entity pages keep their own timeline, and this is where
 * you find a change when you do not already know which row it belongs to. Each line links straight
 * to the entity, so a reading turns into a fix in one click.
 *
 * Three of the four controls narrow the read on the server — kind, action and actor are columns —
 * and the search narrows what came back. That split is deliberate: the words a person types are the
 * sentence on the screen ("reversed an entry", "the worker", a ref), and those words are composed
 * here rather than stored, so no query parameter could find them.
 */
export function ActivityPage() {
  const [kind, setKind] = useState('')
  const [action, setAction] = useState('')
  const [actor, setActor] = useState('')
  const [search, setSearch] = useState('')
  const meta = useMeta()
  const activity = useActivity({
    limit: windowSize,
    ...(kind === '' ? {} : { entity_kind: kind }),
    ...(action === '' ? {} : { action }),
    ...(actor === '' ? {} : { actor_kind: actor }),
  })

  const rows = useMemo(
    () => (activity.data?.audit ?? []).map((row) => activityRow(row, meta.data?.accounts ?? [])),
    [activity.data, meta.data],
  )

  const shown = useMemo(() => rows.filter((row) => activityMatches(row, search)), [rows, search])

  const searching = search.trim() !== ''

  return (
    <div className="space-y-6">
      <PageHeader {...activityCopy} />

      <div className="space-y-3">
        <div className="relative">
          <Search
            className="text-text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
            strokeWidth={1.75}
          />
          <TextInput
            value={search}
            placeholder="Search what happened: reversed, the worker, a ref"
            aria-label="Search the journal"
            className="pl-9"
            onChange={(event) => {
              setSearch(event.target.value)
            }}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3 lg:max-w-2xl">
          <SelectInput
            value={kind}
            options={kinds}
            placeholder="Everything"
            onChange={(next) => {
              setKind(next)
            }}
          />
          <SelectInput
            value={action}
            options={actions}
            placeholder="Any action"
            onChange={(next) => {
              setAction(next)
            }}
          />
          <SelectInput
            value={actor}
            options={actors}
            placeholder="Anyone"
            onChange={(next) => {
              setActor(next)
            }}
          />
        </div>

        {searching ? (
          <Text as="p" tone="caption" className="text-text-faint">
            {shown.length === rows.length
              ? `All ${String(rows.length)} lines match.`
              : `${String(shown.length)} of ${String(rows.length)} lines match.`}
          </Text>
        ) : rows.length < windowSize ? null : (
          <Text as="p" tone="caption" className="text-text-faint">
            The newest {String(windowSize)} lines. Narrow it by kind, action or actor to read
            further back.
          </Text>
        )}
      </div>

      {activity.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {activity.error.message}
        </Text>
      )}

      {shown.length === 0 ? (
        <Panel>
          <PanelBody>
            <Text as="p" tone="muted">
              {activity.isPending
                ? 'Loading'
                : searching
                  ? `Nothing matches “${search.trim()}”.`
                  : 'Nothing has been written yet.'}
            </Text>
          </PanelBody>
        </Panel>
      ) : (
        <Panel>
          <ActivityList rows={shown} />
        </Panel>
      )}
    </div>
  )
}
