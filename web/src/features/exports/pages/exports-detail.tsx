import { useParams } from '@tanstack/react-router'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useTranslation } from 'react-i18next'

import { RefAnchor } from '@/shared/ui/primitives/anchor'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Button } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelHead } from '@/shared/ui/primitives/panel'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { Text } from '@/shared/ui/primitives/text'
import { useExport, useExportEvents, useSaveExport } from '../queries'
import { useExportJobCopy } from '../copy'
import { exportActorLabel, exportEventLabel, exportStatusLabel } from '../model/row'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { absent } from '@/shared/lib/text'

/**
 * One job: what was asked for, how far the worker got, and the file when there is one. The events
 * are the same log the API keeps — queued, started, completed, downloaded — so a stale job is
 * readable instead of mysterious.
 */
export function ExportDetailPage() {
  const apiError = useApiError()
  const { t } = useTranslation()
  const { ref } = useParams({ from: '/manage/exports/$ref' })
  const job = useExport(ref)
  const events = useExportEvents(ref)
  const save = useSaveExport()

  const data = job.data
  const copy = useExportJobCopy(data?.format)
  const ready = data?.status === 'ready'

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {job.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(job.error)}
        </Text>
      )}

      <Panel gap="3" pad="md">
        <PanelHead eyebrow={t('export.job.eyebrow')} />

        <Facts className="border-border grid gap-y-2 border-t pt-3 text-sm">
          <Fact label={t('export.job.status')} value={exportStatusLabel(data?.status, t)} />
          <Fact label={t('export.job.format')} value={data?.format ?? absent} />
          <Fact
            label={t('export.job.window')}
            value={`${data?.from ?? t('export.job.theStart')} ${t('export.job.to')} ${data?.to ?? t('export.job.today')}`}
          />
          <Fact
            label={t('export.job.queued')}
            value={formatDate(data?.created_at, DateFormat.Timestamp)}
          />
          <Fact
            label={t('export.job.started')}
            value={formatDate(data?.started_at, DateFormat.Timestamp)}
          />
          <Fact
            label={t('export.job.finished')}
            value={formatDate(data?.finished_at, DateFormat.Timestamp)}
          />
          <Fact
            label={t('export.job.expires')}
            value={formatDate(data?.expires_at, DateFormat.Timestamp)}
          />
          <Fact
            label={t('export.job.schema')}
            value={data?.schema_version === undefined ? absent : String(data.schema_version)}
          />
          <Fact label={t('export.job.ref')} mono>
            <RefAnchor to="/manage/exports/$ref" value={ref} />
          </Fact>
        </Facts>

        {data?.error_message === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {data.error_message}
          </Text>
        )}

        <div className="flex justify-end">
          <Button
            tone="quiet"
            size="sm"
            disabled={!ready}
            onClick={() => {
              save.mutate({ ref, format: data?.format })
            }}
          >
            {t('common.download')}
          </Button>
        </div>
      </Panel>

      {events.data === undefined || events.data.events.length === 0 ? null : (
        <Panel gap="3" pad="md">
          <PanelHead eyebrow={t('export.job.events')} />
          <List className="divide-border divide-y">
            {events.data.events.map((event) => (
              <ListItem
                key={event.ref}
                className="flex items-baseline justify-between gap-3 py-2.5 text-sm"
              >
                <span className="text-text">{exportEventLabel(event.kind, t)}</span>
                <Text as="span" tone="caption" className="text-text-faint">
                  {exportActorLabel(event.actor, t)} - {formatDate(event.at, DateFormat.Timestamp)}
                </Text>
              </ListItem>
            ))}
          </List>
        </Panel>
      )}
    </div>
  )
}
