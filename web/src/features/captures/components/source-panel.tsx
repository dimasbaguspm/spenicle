import { Eye, FileText } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { Text } from '@/shared/ui/primitives/text'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { cn } from '@/shared/lib/cn'
import { absent } from '@/shared/lib/text'
import { captureKindLabel } from '../model/row'

/**
 * Where a capture came from, shown first: the document the reviewer is judging, a readable text
 * block when there were words, and the download beside both. Nothing technical lives here.
 */
export function CaptureSource({
  url,
  saving,
  error,
  onSave,
  kind,
  receivedAt,
  rail,
  model,
  text,
}: {
  /** the document as an object URL, read by the route that owns the query */
  url: string | undefined
  saving: boolean
  error: string | undefined
  onSave: () => void
  kind: string
  receivedAt: string | undefined
  rail: string | undefined
  model: string | undefined
  /** the words that arrived with it, when there were any: a share sheet or a dictation */
  text: string | undefined
}) {
  const { t } = useTranslation()
  const image = kind === 'image'
  const [open, setOpen] = useState(false)
  const hasText = text !== undefined && text.trim() !== ''

  return (
    <section className="border-border bg-surface-sunken/50 space-y-4 rounded-lg border p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <Text as="p" tone="section">
            {t('capture.source.title')}
          </Text>
          <Text as="p" tone="caption" className="text-text-muted">
            {image
              ? t('capture.source.imageArrived')
              : t('capture.source.arrived', {
                  kind:
                    captureKindLabel(kind, t) === absent
                      ? t('capture.timeline.capture')
                      : captureKindLabel(kind, t),
                })}
            {receivedAt === undefined
              ? ''
              : t('capture.source.onDate', {
                  date: formatDate(receivedAt, DateFormat.Timestamp),
                })}
            {rail === undefined ? '' : t('capture.source.readBy', { rail })}
            {model === undefined ? '' : t('capture.source.model', { model })}.
          </Text>
        </div>

        <div className="flex items-center gap-2">
          {image && url !== undefined ? (
            <Dialog
              size="full"
              open={open}
              onOpenChange={setOpen}
              title={t('capture.source.showTitle')}
              trigger={
                <Button tone="quiet" size="sm">
                  <Eye className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
                  {t('capture.source.show')}
                </Button>
              }
              footer={
                <Button
                  tone="quiet"
                  size="sm"
                  loading={saving}
                  onClick={() => {
                    onSave()
                  }}
                >
                  {t('capture.source.downloadFile')}
                </Button>
              }
            >
              <img
                src={url}
                alt={t('capture.source.alt')}
                className="bg-surface max-h-[78vh] w-full rounded-md object-contain"
              />
            </Dialog>
          ) : url !== undefined ? (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
            >
              <Eye className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
              {t('capture.source.openFile')}
            </a>
          ) : null}

          {url === undefined ? null : (
            <Button
              tone="ghost"
              size="sm"
              loading={saving}
              onClick={() => {
                onSave()
              }}
            >
              {t('capture.source.download')}
            </Button>
          )}
        </div>
      </div>

      {image && url !== undefined ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true)
          }}
          className="focus-visible:ring-accent/50 hidden w-full cursor-zoom-in overflow-hidden rounded-md focus-visible:ring-2 focus-visible:outline-none lg:block"
          aria-label={t('capture.source.showFile')}
        >
          <img
            src={url}
            alt={t('capture.source.alt')}
            className="border-border bg-surface max-h-80 w-full rounded-md border object-contain"
          />
        </button>
      ) : null}

      {!image && url !== undefined && !hasText ? (
        <div className="border-border bg-surface flex items-center gap-2.5 rounded-md border px-3 py-2.5">
          <FileText
            className="text-text-muted size-4 shrink-0"
            aria-hidden="true"
            strokeWidth={1.75}
          />
          <Text as="p" tone="caption" className="text-text-muted">
            {t('capture.source.fileAttached')}
          </Text>
        </div>
      ) : null}

      {hasText ? (
        <p className="border-border bg-surface text-text max-h-72 overflow-auto rounded-md border p-3 text-sm leading-relaxed break-words whitespace-pre-wrap">
          {text}
        </p>
      ) : null}

      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}
    </section>
  )
}
