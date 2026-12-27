import { Paperclip, Send, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { TextAreaInput } from '@/shared/ui/primitives/text-area-input'

export function Composer({
  text,
  onText,
  file,
  onFile,
  enabled,
  sending,
  uploading,
  error,
  onClearFile,
  onSend,
}: {
  text: string
  onText: (text: string) => void
  file: File | undefined
  onFile: (file: File | undefined) => void
  enabled: boolean
  sending: boolean
  uploading: boolean
  error: string | undefined
  onClearFile: () => void
  onSend: () => void
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const working = sending || uploading
  const canSend = enabled && !working && (text.trim() !== '' || file !== undefined)

  useEffect(() => {
    if (file === undefined && input.current !== null) {
      input.current.value = ''
    }
  }, [file])

  return (
    <form
      className="border-border/70 border-t px-3 py-3 sm:px-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSend) {
          onSend()
        }
      }}
    >
      <div className="mx-auto w-full max-w-2xl space-y-2">
        {error === undefined ? null : (
          <p className="text-danger px-1 text-xs" role="alert">
            {error}
          </p>
        )}
        {file === undefined ? null : (
          <div className="border-border bg-surface-sunken inline-flex max-w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm">
            <Paperclip className="text-text-muted size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{file.name}</span>
            <button
              type="button"
              className="text-text-muted hover:text-text rounded p-0.5"
              aria-label={t('assistant.removeFile')}
              disabled={working}
              onClick={onClearFile}
            >
              <X className="size-3.5" aria-hidden="true" strokeWidth={2} />
            </button>
          </div>
        )}

        <div className="border-border bg-surface-raised focus-within:border-accent/60 flex items-end gap-1.5 rounded-xl border p-1.5 transition-colors">
          <input
            ref={input}
            type="file"
            accept="text/csv,.csv"
            className="hidden"
            aria-label={t('assistant.attach')}
            onChange={(event) => {
              onFile(event.target.files?.[0])
            }}
          />
          <Button
            tone="ghost"
            size="sm"
            className="size-9 shrink-0 px-0"
            aria-label={t('assistant.attach')}
            disabled={!enabled || working}
            onClick={() => {
              input.current?.click()
            }}
          >
            <Paperclip className="size-4" aria-hidden="true" strokeWidth={1.75} />
            <span className="sr-only">{t('assistant.attach')}</span>
          </Button>

          <TextAreaInput
            value={text}
            rows={1}
            className="max-h-40 min-h-9 flex-1 resize-none border-0 bg-transparent py-1.5 shadow-none focus-visible:outline-none"
            placeholder={
              file === undefined ? t('assistant.placeholder') : t('assistant.placeholderAttached')
            }
            aria-label={t('assistant.message')}
            disabled={!enabled || working}
            onChange={(event) => {
              onText(event.target.value)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                if (canSend) {
                  onSend()
                }
              }
            }}
          />

          <Button
            type="submit"
            size="sm"
            className="h-9 shrink-0"
            leadingIcon={Send}
            loading={working}
            disabled={!canSend}
          >
            {t('assistant.send')}
          </Button>
        </div>

        {enabled ? null : <p className="text-text-faint px-1 text-xs">{t('assistant.offHint')}</p>}
      </div>
    </form>
  )
}
