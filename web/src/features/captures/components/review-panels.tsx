import type { Capture } from '@/shared/api/types'
import { useTranslation } from 'react-i18next'
import { RefAnchor } from '@/shared/ui/primitives/anchor'
import { Clipboard } from '@/shared/ui/primitives/clipboard'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { shortRef } from '@/shared/lib/ref'
import { cn } from '@/shared/lib/cn'

import type { Draft } from '../model/draft'
import { captureStatus } from '../model/status'
import { captureKindLabel } from '../model/row'

/** What the instance knows about the row itself: status, refs and the rail that read it. */
export function CaptureDetails({ capture }: { capture: Capture | undefined }) {
  const { t } = useTranslation()
  const rows: {
    label: string
    value: string
    copy?: boolean
    mono?: boolean
    kind?: 'ref' | 'short'
  }[] = [
    {
      label: t('capture.details.status'),
      value: capture?.status === undefined ? '' : captureStatus(capture.status, t).label,
    },
    {
      label: t('capture.details.kind'),
      value: capture?.kind === undefined ? '' : captureKindLabel(capture.kind, t).toLowerCase(),
    },
    {
      label: t('capture.details.ref'),
      value: capture?.ref ?? '',
      copy: true,
      mono: true,
      kind: 'ref' as const,
    },
    {
      label: t('capture.details.arrived'),
      value:
        capture?.received_at === undefined
          ? ''
          : formatDate(capture.received_at, DateFormat.Timestamp),
    },
    { label: t('capture.details.rail'), value: capture?.extraction_rail ?? '' },
    { label: t('capture.details.model'), value: capture?.extraction_model ?? '', copy: true },
    {
      label: t('capture.details.job'),
      value: capture?.job_ref ?? '',
      copy: true,
      mono: true,
      kind: 'short' as const,
    },
    {
      label: t('capture.details.resolved'),
      value:
        capture?.resolved_at === undefined
          ? ''
          : formatDate(capture.resolved_at, DateFormat.Timestamp),
    },
  ].filter((row) => row.value !== '')

  return (
    <Facts className="space-y-2">
      {rows.map((row) => (
        <Fact
          key={row.label}
          label={row.label}
          value={row.value}
          copy={row.copy ?? false}
          mono={row.mono ?? false}
        >
          {row.kind === 'ref' ? (
            <RefAnchor to="/manage/captures/$ref" value={row.value} />
          ) : row.kind === 'short' ? (
            <span className="font-mono" title={row.value}>
              {shortRef(row.value)}
            </span>
          ) : undefined}
        </Fact>
      ))}
    </Facts>
  )
}

/** What the rail answered, laid out to verify against the document instead of parsed as admin data. */
export function ReadPanel({
  draft,
  facts,
  raw,
}: {
  draft: Draft
  facts: { label: string; value: string }[]
  raw: string | undefined
}) {
  const { t } = useTranslation()

  return (
    <section className="border-border bg-surface/40 space-y-4 rounded-lg border p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Text as="p" tone="section">
          {t('capture.read.eyebrow')}
        </Text>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 text-[0.6875rem] font-medium',
            draft.valid ? 'text-success' : 'text-warning',
          )}
        >
          <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
          {draft.valid ? t('capture.read.complete') : t('capture.read.doubts')}
        </span>
      </div>

      {facts.length === 0 ? (
        <Text as="p" tone="muted">
          {t('capture.read.nothing')}
        </Text>
      ) : (
        <Facts className="border-border bg-border grid gap-px overflow-hidden rounded-md border sm:grid-cols-2">
          {facts.map((fact) => (
            <Fact
              key={fact.label}
              label={fact.label}
              value={fact.value}
              copy
              className="bg-surface px-3 py-2.5"
            />
          ))}
        </Facts>
      )}

      {draft.items.length === 0 ? null : (
        <div className="space-y-1">
          <Text as="p" tone="caption" className="text-text-faint">
            {t('capture.read.itemsLabel')}
          </Text>
          <Text as="p" tone="body" className="text-sm">
            {draft.items.join(' · ')}
          </Text>
        </div>
      )}

      {draft.violations.length === 0 ? null : (
        <List className="space-y-1">
          {draft.violations.map((line) => (
            <ListItem key={line}>
              <Text as="p" tone="caption" className="text-danger">
                {t('capture.read.unsure', { line })}
              </Text>
            </ListItem>
          ))}
        </List>
      )}

      {raw === undefined || raw === '' ? null : (
        <details className="group">
          <summary className="text-text-faint hover:text-text flex cursor-pointer list-none items-center gap-2 text-[0.625rem] tracking-[0.12em] uppercase [&::-webkit-details-marker]:hidden">
            {t('capture.read.raw')}
            <Clipboard compact value={pretty(raw)} />
          </summary>
          <pre className="border-border bg-surface mt-2 max-h-72 overflow-auto rounded-md border p-3 text-xs whitespace-pre-wrap">
            {pretty(raw)}
          </pre>
        </details>
      )}
    </section>
  )
}

/** The answer as the rail wrote it, indented when it parses and verbatim when it does not. */
function pretty(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}
