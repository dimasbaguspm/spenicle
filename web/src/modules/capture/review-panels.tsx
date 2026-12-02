import type { Capture } from '@/api/types'
import { useTranslation } from 'react-i18next'
import { Clipboard } from '@/components/primitives/clipboard'
import { Facts, Fact } from '@/components/primitives/facts'
import { List, ListItem } from '@/components/primitives/list'
import { Panel, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { DateFormat, formatDate } from '@/lib/date'

import type { Draft } from './draft'

/** What the instance knows about the row itself: status, refs and the rail that read it. */
export function CaptureDetails({ capture }: { capture: Capture | undefined }) {
  const { t } = useTranslation()
  const rows = [
    { label: t('capture.details.status'), value: capture?.status ?? '' },
    { label: t('capture.details.kind'), value: capture?.kind ?? '' },
    { label: t('capture.details.ref'), value: capture?.ref ?? '', copy: true, mono: true },
    {
      label: t('capture.details.arrived'),
      value:
        capture?.received_at === undefined
          ? ''
          : formatDate(capture.received_at, DateFormat.Timestamp),
    },
    { label: t('capture.details.rail'), value: capture?.extraction_rail ?? '' },
    { label: t('capture.details.model'), value: capture?.extraction_model ?? '', copy: true },
    { label: t('capture.details.job'), value: capture?.job_ref ?? '', copy: true, mono: true },
    {
      label: t('capture.details.resolved'),
      value:
        capture?.resolved_at === undefined
          ? ''
          : formatDate(capture.resolved_at, DateFormat.Timestamp),
    },
  ].filter((row) => row.value !== '')

  return (
    <Panel gap="3" pad="md">
      <PanelHead eyebrow={t('capture.details.eyebrow')} />

      <Facts className="space-y-2">
        {rows.map((row) => (
          <Fact
            key={row.label}
            label={row.label}
            value={row.value}
            copy={row.copy ?? false}
            mono={row.mono ?? false}
          />
        ))}
      </Facts>
    </Panel>
  )
}

/** What the rail answered, printed so every figure is checked against the document. */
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
    <Panel gap="4" pad="md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PanelHead eyebrow={t('capture.read.eyebrow')} />
        <span
          className={`text-[0.625rem] tracking-[0.12em] uppercase ${
            draft.valid ? 'text-success' : 'text-warning'
          }`}
        >
          {draft.valid ? t('capture.read.complete') : t('capture.read.doubts')}
        </span>
      </div>

      {facts.length === 0 ? (
        <Text as="p" tone="muted">
          {t('capture.read.nothing')}
        </Text>
      ) : (
        <Facts className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
          {facts.map((fact) => (
            <Fact key={fact.label} label={fact.label} value={fact.value} copy />
          ))}
        </Facts>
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
        <details className="group" open={!draft.valid}>
          <summary className="text-text-muted hover:text-text flex cursor-pointer items-center gap-2 text-[0.625rem] tracking-[0.12em] uppercase">
            {t('capture.read.raw')}
            <Clipboard compact value={pretty(raw)} />
          </summary>
          <pre className="border-border bg-surface mt-2 max-h-72 overflow-auto rounded-md border p-3 text-xs whitespace-pre-wrap">
            {pretty(raw)}
          </pre>
        </details>
      )}
    </Panel>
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
