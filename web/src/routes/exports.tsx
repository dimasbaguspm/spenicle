import { Link } from '@tanstack/react-router'
import { Plus, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, buttonStyles } from '@/components/primitives/button'
import { EmptyState, ExportGlyph, SearchGlyph } from '@/components/primitives/empty'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { DebounceForm, TextField } from '@/components/primitives/form'
import { useApiError } from '@/hooks/use-api-error'
import { useExports, useRefreshExports, useSaveExport } from '@/hooks/queries/use-exports'
import { cn } from '@/lib/cn'
import { ExportList, useExportsCopy } from '@/modules'

/** What the worker has rendered, newest first, with the file saved from a blob. */
export function ExportsPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useExportsCopy()
  const [query, setQuery] = useState('')
  const exports = useExports({ limit: 100 })
  const refresh = useRefreshExports()
  const save = useSaveExport()

  const needle = query.trim().toLowerCase()
  const jobs = (exports.data?.exports ?? []).filter(
    (job) =>
      needle === '' ||
      job.ref.includes(needle) ||
      (job.format ?? '').toLowerCase().includes(needle) ||
      (job.status ?? '').toLowerCase().includes(needle),
  )

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <div className="flex items-center gap-2">
            <Button
              tone="quiet"
              size="sm"
              leadingIcon={RefreshCw}
              onClick={() => {
                refresh.mutate()
              }}
            >
              {t('credential.refresh')}
            </Button>
            <Link
              to="/manage/exports/new"
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
              {t('credential.newExport')}
            </Link>
          </div>
        }
      />

      <DebounceForm<{ q: string }>
        className="max-w-sm"
        defaultValues={{ q: '' }}
        onDebounce={(values) => {
          setQuery(values.q)
        }}
      >
        {() => (
          <TextField<{ q: string }> name="q" label="Search" placeholder="format, status or ref" />
        )}
      </DebounceForm>

      {exports.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(exports.error)}
        </Text>
      )}

      {jobs.length === 0 ? (
        <Panel>
          {exports.isPending ? (
            <EmptyState glyph={<ExportGlyph />} title={t('export.list.reading')}>
              {t('credential.queuedSoon')}
            </EmptyState>
          ) : (
            <EmptyState
              glyph={needle === '' ? <ExportGlyph /> : <SearchGlyph />}
              title={needle === '' ? t('export.list.emptyTitle') : t('export.list.nothingMatches')}
              action={
                needle === '' ? (
                  <Link
                    to="/manage/exports/new"
                    className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
                  >
                    <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
                    {t('credential.newExport')}
                  </Link>
                ) : undefined
              }
            >
              {needle === ''
                ? 'A job renders the ledger — one JSON document, or a zip of sheets — and keeps the file for a month.'
                : t('export.list.noMatch')}
            </EmptyState>
          )}
        </Panel>
      ) : (
        <Panel>
          <ExportList
            jobs={jobs}
            onDownload={(job) => {
              save.mutate(job)
            }}
          />
        </Panel>
      )}
    </div>
  )
}
