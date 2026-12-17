import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/shared/ui/primitives/button'
import { EmptyState, ImportGlyph, SearchGlyph } from '@/shared/ui/primitives/empty'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { DebounceForm, TextField } from '@/shared/ui/primitives/form'
import { SkeletonRows } from '@/shared/ui/primitives/skeleton'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useImports } from '../queries'
import { cn } from '@/shared/lib/cn'
import { ImportList } from '../components/import-list'
import { useImportsCopy } from '../copy'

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
            <SkeletonRows rows={4} />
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
