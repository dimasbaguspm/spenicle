import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/components/primitives/button'
import { EmptyState, ImportGlyph, SearchGlyph } from '@/components/primitives/empty'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { DebounceForm, TextField } from '@/components/primitives/form'
import { useApiError } from '@/hooks/use-api-error'
import { useImports } from '@/hooks/queries/use-imports'
import { cn } from '@/lib/cn'
import { ImportList, useImportsCopy } from '@/modules'

/**
 * Every statement this instance has seen. Uploading has its own page; this one searches what is
 * already here and opens a draft for review.
 */
export function ImportsPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useImportsCopy()
  const [query, setQuery] = useState('')
  const batches = useImports({ limit: 100 })

  const needle = query.trim().toLowerCase()
  const rows = (batches.data?.imports ?? []).filter(
    (batch) =>
      needle === '' ||
      batch.ref.includes(needle) ||
      (batch.filename ?? '').toLowerCase().includes(needle),
  )

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            to="/manage/imports/new"
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('import.list.newLabel')}
          </Link>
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
          <TextField<{ q: string }>
            name="q"
            label={t('import.list.search')}
            placeholder={t('import.list.searchPlaceholder')}
          />
        )}
      </DebounceForm>

      {batches.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(batches.error)}
        </Text>
      )}

      {rows.length === 0 ? (
        <Panel>
          {batches.isPending ? (
            <EmptyState glyph={<ImportGlyph />} title={t('import.list.reading')}>
              {t('credential.statementsSoon')}
            </EmptyState>
          ) : (
            <EmptyState
              glyph={needle === '' ? <ImportGlyph /> : <SearchGlyph />}
              title={needle === '' ? t('import.list.emptyTitle') : t('import.list.nothingMatches')}
              action={
                needle === '' ? (
                  <Link
                    to="/manage/imports/new"
                    className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
                  >
                    <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
                    {t('import.list.newLabel')}
                  </Link>
                ) : undefined
              }
            >
              {needle === ''
                ? 'A statement is a CSV with the columns occurred_on, amount_minor and description. It lands as a draft, and nothing posts until you say so.'
                : t('import.list.noMatch')}
            </EmptyState>
          )}
        </Panel>
      ) : (
        <Panel>
          <ImportList batches={rows} />
        </Panel>
      )}
    </div>
  )
}
