import { useParams } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { List, ListItem } from '@/shared/ui/primitives/list'
import { Button } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { Text } from '@/shared/ui/primitives/text'
import { useImport, useImportEvents, usePatchImportRow, useReviewImport } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMoney } from '@/shared/hooks/use-money'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { absent } from '@/shared/lib/text'
import { StatementTable } from '../components/statement-table'
import { importActorLabel, importEventLabel, importStatusLabel, statementRow } from '../model/row'
import { useImportFailureCopy, useImportJobCopy } from '../copy'

/**
 * One statement as a draft you can overrule: every row is accepted or skipped on its own, and the
 * batch is closed once, by the commit that posts the accepted rows or by the reject that keeps the
 * evidence and posts nothing.
 */
export function ImportReviewPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const failure = useImportFailureCopy()
  const { ref } = useParams({ from: '/manage/imports/$ref' })
  const batch = useImport(ref)
  const events = useImportEvents(ref, { limit: 50 })
  const meta = useMeta()
  const money = useMoney()
  const review = useReviewImport()
  const patch = usePatchImportRow()

  const detail = batch.data
  const copy = useImportJobCopy(detail?.filename)
  const rows = (detail?.rows ?? []).map((row) =>
    statementRow(row, meta.data?.accounts ?? [], meta.data?.payees ?? [], money.scale, t),
  )

  if (batch.error !== null) {
    return (
      <div className="space-y-6">
        <PageHeader {...failure} />
        <Panel>
          <PanelBody>
            <Text as="p" tone="muted" role="alert">
              {apiError(batch.error)}
            </Text>
          </PanelBody>
        </Panel>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          <PanelHead
            eyebrow={detail?.status === 'draft' ? t('import.draft') : t('import.statement')}
          />

          <Facts className="text-text-muted mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <Fact label={t('import.detail.status')} value={importStatusLabel(detail?.status, t)} />
            <Fact
              label={t('import.detail.rows')}
              value={detail?.rows_total === undefined ? absent : String(detail.rows_total)}
            />
            <Fact label={t('import.detail.currency')} value={detail?.currency ?? absent} />
            <Fact
              label={t('import.detail.closed')}
              value={
                detail?.committed_at === undefined
                  ? detail?.rejected_at === undefined
                    ? absent
                    : t('import.detail.rejectedAt', {
                        date: formatDate(detail.rejected_at, DateFormat.Timestamp),
                      })
                  : t('import.detail.committedAt', {
                      date: formatDate(detail.committed_at, DateFormat.Timestamp),
                    })
              }
            />
            <Fact
              label={t('import.detail.expires')}
              value={formatDate(detail?.expires_at, DateFormat.Iso)}
            />
          </Facts>

          {detail === undefined ? (
            <Text as="p" tone="muted" className="mt-4">
              {t('credential.loadingRows')}
            </Text>
          ) : null}

          {detail === undefined ||
          (detail.status !== 'draft' && detail.status !== 'committing') ? null : (
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <Button
                tone="quiet"
                loading={review.isPending}
                onClick={() => {
                  review.mutate({ ref, body: { action: 'reject' } })
                }}
              >
                {t('credential.discard')}
              </Button>
              <Button
                loading={review.isPending}
                onClick={() => {
                  review.mutate({ ref, body: { action: 'commit' } })
                }}
              >
                {t('credential.commitRows')}
              </Button>
            </div>
          )}

          {review.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {apiError(review.error)}
            </Text>
          )}
          {patch.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {apiError(patch.error)}
            </Text>
          )}
        </PanelBody>
      </Panel>

      {batch.isPending ? (
        <Panel>
          <PanelBody>
            <Text as="p" tone="muted">
              {t('common.loading')}
            </Text>
          </PanelBody>
        </Panel>
      ) : (
        <Panel>
          <StatementTable
            rows={rows}
            open={detail?.status === 'draft'}
            onToggle={(row) => {
              patch.mutate({
                ref,
                index: row.index,
                body: { status: row.status === 'accepted' ? 'skipped' : 'accepted' },
              })
            }}
          />
        </Panel>
      )}

      {events.data === undefined || events.data.events.length === 0 ? null : (
        <Panel>
          <PanelBody>
            <PanelHead eyebrow={t('import.detail.events')} />
            <List className="divide-border mt-3 divide-y">
              {events.data.events.map((event) => (
                <ListItem
                  key={event.ref}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <span className="text-text">
                    {event.row_index === undefined
                      ? importEventLabel(event.kind, t)
                      : t('import.detail.eventRow', {
                          kind: importEventLabel(event.kind, t),
                          index: event.row_index,
                        })}
                  </span>
                  <Text as="span" tone="caption" className="text-text-faint">
                    {importActorLabel(event.actor, t)} -{' '}
                    {formatDate(event.at, DateFormat.Timestamp)}
                  </Text>
                </ListItem>
              ))}
            </List>
          </PanelBody>
        </Panel>
      )}
    </div>
  )
}
