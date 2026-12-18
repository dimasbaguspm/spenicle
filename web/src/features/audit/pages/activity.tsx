import { useNavigate, useSearch } from '@tanstack/react-router'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useDrawerRouter, useDrawerSlot } from '@/app/providers'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { Button } from '@/shared/ui/primitives/button'
import { QueryDrawer } from '@/shared/ui/primitives/form'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { Text } from '@/shared/ui/primitives/text'

import { ActivityChart } from '../components/activity-chart'
import { ActivityFilterFields } from '../components/activity-filters'
import { ActivityList } from '../components/activity-list'
import { ActivitySummary } from '../components/activity-summary'
import { ActivityTimeline } from '../components/activity-timeline'
import { ActivityToolbar } from '../components/activity-toolbar'
import { activityMatches, activityRow } from '../model/activity'
import {
  activityDraft,
  activityFilterCount,
  activityQuery,
  type ActivitySearch,
} from '../model/search'
import { useActivityCopy } from '../copy'
import { useActivityPages } from '../queries'

/**
 * The journal explorer: URL filters and a drawer narrow by time, kind, action and actor; the
 * summary and day chart make the shape readable; the timeline groups by day (or kind/actor) and
 * every line still opens the row that changed.
 */
export function ActivityPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useActivityCopy()
  const navigate = useNavigate({ from: '/manage/activity' })
  const search = useSearch({ from: '/manage/activity' })
  const meta = useMeta()
  const { isOpen, openDrawer, closeDrawer } = useDrawerRouter()

  const query = useMemo(() => activityQuery(search), [search])
  const activity = useActivityPages(query)
  const rows = useMemo(
    () =>
      (activity.data?.pages ?? [])
        .flatMap((page) => page.audit)
        .map((row) => activityRow(row, meta.data?.accounts ?? [], t)),
    [activity.data?.pages, meta.data?.accounts, t],
  )
  const shown = useMemo(
    () => rows.filter((row) => activityMatches(row, search.q ?? '')),
    [rows, search.q],
  )
  const view = search.view ?? 'timeline'
  const group = search.group ?? 'day'
  const activeDay =
    search.from !== undefined && search.to !== undefined && search.from === search.to
      ? search.from
      : undefined
  const activeCount = activityFilterCount(search)
  const opened = isOpen('activity-filters', 'activity')

  const update = (next: ActivitySearch) => {
    void navigate({ search: activityDraft(next), replace: true })
  }

  const apply = (next: ActivitySearch) => {
    const merged = activityDraft({
      ...search,
      ...next,
      q: next.q ?? search.q,
      group: next.group ?? search.group,
      view: next.view ?? search.view,
    })
    void navigate({ search: merged, replace: true })
  }

  const clearFilters = () => {
    update({
      q: undefined,
      kind: undefined,
      action: undefined,
      actor: undefined,
      from: undefined,
      to: undefined,
      group: search.group,
      view: search.view,
    })
  }

  useDrawerSlot({
    kind: 'activity-filters',
    drawerId: 'activity',
    render: (controls) => (
      <QueryDrawer<ActivitySearch>
        open={controls.open}
        onOpenChange={controls.onOpenChange}
        label={t('entry.filters.title')}
        description={t('settings.activity.filterHint')}
        values={search}
        onApply={apply}
        onClear={clearFilters}
        clearDisabled={activeCount === 0}
        normalize={activityDraft}
        submitLabel={t('common.apply')}
        finalFocusEl={controls.finalFocusEl}
      >
        <ActivityFilterFields />
      </QueryDrawer>
    ),
  })

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <ActivityToolbar
        search={search}
        view={view}
        group={group}
        loading={activity.isPending}
        shownCount={shown.length}
        totalCount={rows.length}
        opened={opened}
        onUpdate={update}
        onOpenFilters={() => {
          if (opened) {
            closeDrawer()
          } else {
            openDrawer('activity-filters', 'activity')
          }
        }}
      />

      {activity.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(activity.error)}
        </Text>
      )}

      {activity.isPending ? (
        <Panel>
          <SkeletonRows rows={4} />
        </Panel>
      ) : shown.length === 0 ? (
        <Panel className="p-5 sm:p-6">
          <Text as="p" tone="muted">
            {activeCount > 0
              ? t('settings.activity.nothingFiltered')
              : t('settings.activity.empty')}
          </Text>
        </Panel>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            <ActivitySummary rows={shown} />
            <ActivityChart
              rows={shown}
              activeDay={activeDay}
              onPickDay={(day) => {
                const next = activeDay === day ? undefined : day
                update({ ...search, from: next, to: next })
              }}
            />
          </div>

          <Panel>
            {view === 'table' ? (
              <ActivityList rows={shown} />
            ) : (
              <ActivityTimeline rows={shown} group={group} />
            )}
            {activity.hasNextPage ? (
              <div className="border-border flex justify-center border-t p-4">
                <Button
                  type="button"
                  tone="quiet"
                  size="sm"
                  loading={activity.isFetchingNextPage}
                  onClick={() => {
                    void activity.fetchNextPage()
                  }}
                >
                  {t('common.loadMore')}
                </Button>
              </div>
            ) : null}
          </Panel>
        </>
      )}

      {!activity.isPending && shown.length > 0 && activity.hasNextPage ? (
        <Text as="p" tone="caption" className="text-text-faint">
          {t('settings.activity.windowNote', { count: rows.length })}
        </Text>
      ) : null}
    </div>
  )
}
