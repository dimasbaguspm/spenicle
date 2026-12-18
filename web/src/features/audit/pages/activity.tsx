import { useTranslation } from 'react-i18next'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { useActivity } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { ActivityList } from '../components/activity-list'
import { activityMatches, activityRow } from '../model/activity'
import { useActivityCopy } from '../copy'

const kinds: { key: string; value: string }[] = [
  { key: 'settings.activity.allKinds', value: '' },
  { key: 'settings.activity.kinds.entry', value: 'ledger_entry' },
  { key: 'settings.activity.kinds.account', value: 'account' },
  { key: 'settings.activity.kinds.payee', value: 'payee' },
  { key: 'settings.activity.kinds.rule', value: 'categorization_rule' },
  { key: 'settings.activity.kinds.recurring', value: 'recurring_rule' },
  { key: 'settings.activity.kinds.token', value: 'api_token' },
  { key: 'settings.activity.kinds.setting', value: 'setting' },
]

const actions: { key: string; value: string }[] = [
  { key: 'settings.activity.allActions', value: '' },
  { key: 'settings.activity.actions.create', value: 'create' },
  { key: 'settings.activity.actions.update', value: 'update' },
  { key: 'settings.activity.actions.reverse', value: 'reverse' },
  { key: 'settings.activity.actions.approve', value: 'approve' },
  { key: 'settings.activity.actions.reject', value: 'reject' },
  { key: 'settings.activity.actions.revoke', value: 'revoke' },
  { key: 'settings.activity.actions.reconcile', value: 'reconcile' },
  { key: 'settings.activity.actions.unreconcile', value: 'unreconcile' },
]

const actors: { key: string; value: string }[] = [
  { key: 'settings.activity.anyone', value: '' },
  { key: 'settings.activity.actors.you', value: 'user' },
  { key: 'settings.activity.actors.worker', value: 'worker' },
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
  const apiError = useApiError()
  const { t } = useTranslation()
  const copy = useActivityCopy()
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
    () => (activity.data?.audit ?? []).map((row) => activityRow(row, meta.data?.accounts ?? [], t)),
    [activity.data, meta.data, t],
  )

  const shown = useMemo(() => rows.filter((row) => activityMatches(row, search)), [rows, search])

  const searching = search.trim() !== ''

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
            placeholder={t('settings.activity.search')}
            aria-label={t('settings.activity.searchLabel')}
            className="pl-9"
            onChange={(event) => {
              setSearch(event.target.value)
            }}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3 lg:max-w-2xl">
          <SelectInput
            value={kind}
            options={kinds.map((row) => ({ value: row.value, label: t(row.key as never) }))}
            placeholder={t('settings.activity.allKinds')}
            onChange={(next) => {
              setKind(next)
            }}
          />
          <SelectInput
            value={action}
            options={actions.map((row) => ({ value: row.value, label: t(row.key as never) }))}
            placeholder={t('settings.activity.allActions')}
            onChange={(next) => {
              setAction(next)
            }}
          />
          <SelectInput
            value={actor}
            options={actors.map((row) => ({ value: row.value, label: t(row.key as never) }))}
            placeholder={t('settings.activity.anyone')}
            onChange={(next) => {
              setActor(next)
            }}
          />
        </div>

        {searching ? (
          <Text as="p" tone="caption" className="text-text-faint">
            {shown.length === rows.length
              ? t('settings.activity.searchAll', { count: rows.length })
              : t('settings.activity.searchSome', {
                  shown: shown.length,
                  total: rows.length,
                })}
          </Text>
        ) : rows.length < windowSize ? null : (
          <Text as="p" tone="caption" className="text-text-faint">
            {t('settings.activity.windowNote', { count: windowSize })}
          </Text>
        )}
      </div>

      {activity.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(activity.error)}
        </Text>
      )}

      {shown.length === 0 ? (
        <Panel>
          <PanelBody>
            <Text as="p" tone="muted">
              {activity.isPending
                ? t('settings.activity.loading')
                : searching
                  ? t('settings.activity.nothingQuery', { query: search.trim() })
                  : t('settings.activity.empty')}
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
