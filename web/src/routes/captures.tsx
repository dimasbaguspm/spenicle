import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { EmptyState, ReceiptGlyph, SearchGlyph } from '@/components/primitives/empty'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelHead } from '@/components/primitives/panel'
import { SelectInput } from '@/components/primitives/select-input'
import { Text } from '@/components/primitives/text'
import { DebounceForm, TextField } from '@/components/primitives/form'
import { useCaptures } from '@/hooks/queries/use-captures'
import { useMeta } from '@/hooks/queries/use-meta'
import { useApiError } from '@/hooks/use-api-error'
import { useMoney } from '@/hooks/use-money'
import { cn } from '@/lib/cn'
import { CaptureList, captureRow, useCapturesCopy } from '@/modules'

/** The two questions a queue answers, then the exact states behind them. The words are the catalog's. */
const statuses = [
  { key: 'capture.filters.open', value: 'open' },
  { key: 'capture.filters.settled', value: 'settled' },
  { key: 'capture.filters.all', value: 'all' },
  { key: 'capture.filters.pending', value: 'pending' },
  { key: 'capture.filters.extracting', value: 'extracting' },
  { key: 'capture.filters.duplicate', value: 'duplicate' },
  { key: 'capture.filters.failed', value: 'failed' },
  { key: 'capture.filters.approved', value: 'approved' },
  { key: 'capture.filters.rejected', value: 'rejected' },
] as const

type Status = (typeof statuses)[number]['value']

const openStatuses = new Set(['pending', 'duplicate', 'extracting'])

/**
 * The inbox: what arrived, in the order it arrived, narrowed by a search that reads the text the
 * intake sent and the ref it stamped. Nothing is hidden once it is settled — an approved or a
 * rejected capture is part of the record, so the filter starts on "To review" and never deletes.
 */
export function CapturesPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useCapturesCopy()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<Status>('open')
  const captures = useCaptures({ limit: 100 })
  const meta = useMeta()
  const money = useMoney()

  const unitsOf = (code: string): number =>
    meta.data?.currencies.find((row) => row.code === code)?.minor_units ?? money.scale.units
  const needle = query.trim().toLowerCase()
  const rows = (captures.data?.captures ?? [])
    .filter((capture) => {
      if (status === 'all') {
        return true
      }

      const open = openStatuses.has(capture.status)

      return status === 'open' ? open : status === 'settled' ? !open : capture.status === status
    })
    .filter(
      (capture) =>
        needle === '' ||
        capture.ref.includes(needle) ||
        (capture.raw_text ?? '').toLowerCase().includes(needle) ||
        (capture.draft_json ?? '').toLowerCase().includes(needle),
    )
    .map((capture) => captureRow(capture, unitsOf))

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('capture.details.status')}>
          <SelectInput
            value={status}
            options={statuses.map((row) => ({ value: row.value, label: t(row.key) }))}
            onChange={(next) => {
              setStatus(statuses.find((row) => row.value === next)?.value ?? 'open')
            }}
          />
        </Field>

        <DebounceForm<{ q: string }>
          className="max-w-sm flex-1"
          defaultValues={{ q: '' }}
          onDebounce={(values) => {
            setQuery(values.q)
          }}
        >
          {() => (
            <TextField<{ q: string }>
              name="q"
              label={t('capture.filters.search')}
              placeholder={t('capture.filters.searchPlaceholder')}
            />
          )}
        </DebounceForm>
      </div>

      {captures.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {apiError(captures.error)}
        </Text>
      )}

      <Panel pad="md">
        {rows.length === 0 ? (
          <EmptyState
            glyph={needle === '' ? <ReceiptGlyph /> : <SearchGlyph />}
            title={
              needle === '' ? t('capture.filters.emptyQueue') : t('capture.filters.nothingMatches')
            }
            action={
              <Link
                to={needle === '' ? '/manage/captures/new' : '/ledger'}
                className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
              >
                {needle === ''
                  ? t('capture.filters.captureOne')
                  : t('capture.filters.openRegister')}
                <ArrowRight className="size-3.5" aria-hidden="true" strokeWidth={2} />
              </Link>
            }
          >
            {needle === '' ? t('capture.filters.emptyBody') : t('capture.filters.noMatch')}
          </EmptyState>
        ) : (
          <>
            <PanelHead eyebrow={t('capture.filters.eyebrow')} />
            <div className="pt-4">
              <CaptureList rows={rows} />
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}
