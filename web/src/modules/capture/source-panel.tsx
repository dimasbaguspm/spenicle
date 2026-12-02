import { Eye } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/primitives/button'
import { Dialog } from '@/components/primitives/dialog'
import { Text } from '@/components/primitives/text'
import { DateFormat, formatDate } from '@/lib/date'

/**
 * Where a capture came from, said first and shown when it is an image: the bytes the reviewer is
 * judging, at thumbnail size, with one Show that opens the file whole. The download stays beside
 * it, because the reviewer's copy is the evidence.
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

  return (
    <section className="border-border bg-surface-sunken space-y-4 rounded-lg border p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Text as="p" tone="section">
            {t('capture.source.title')}
          </Text>
          <Text as="p" tone="body" className="text-sm">
            {image ? t('capture.source.imageArrived') : t('capture.source.arrived', { kind })}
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
          {image && url === undefined ? null : (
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
              {url === undefined ? (
                <Text as="p" tone="muted">
                  {t('capture.source.reading')}
                </Text>
              ) : (
                <img
                  src={url}
                  alt={t('capture.source.alt')}
                  className="bg-surface max-h-[78vh] w-full rounded-md object-contain"
                />
              )}
            </Dialog>
          )}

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
        </div>
      </div>

      {text === undefined || text.trim() === '' ? null : (
        <Text
          as="p"
          tone="body"
          className="border-border bg-surface max-h-56 overflow-auto rounded-md border p-3 text-sm whitespace-pre-wrap"
        >
          {text}
        </Text>
      )}

      {image && url !== undefined ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true)
          }}
          className="focus-visible:ring-accent/50 block w-full cursor-zoom-in overflow-hidden rounded-md focus-visible:ring-2 focus-visible:outline-none"
          aria-label={t('capture.source.showFile')}
        >
          <img
            src={url}
            alt={t('capture.source.alt')}
            className="border-border bg-surface max-h-56 w-full rounded-md border object-contain"
          />
        </button>
      ) : null}

      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}

      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}
    </section>
  )
}
