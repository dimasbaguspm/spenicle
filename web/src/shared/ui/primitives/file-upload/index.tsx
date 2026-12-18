import { FileUpload as ArkFileUpload } from '@ark-ui/react/file-upload'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'

type FileUploadProps = {
  accept?: Record<string, string[]> | undefined
  multiple?: boolean | undefined
  onFilesChange?: ((files: File[]) => void) | undefined
  label?: string | undefined
  /**
   * The control that opens the picker, when a dropzone is the wrong shape: a scanner has one round
   * button in a corner, not a dashed rectangle. It is cloned by Ark, so it must be one focusable
   * element of ours — a `Button`.
   */
  trigger?: ReactNode | undefined
}

/** Ark owns the dropzone, the hidden input and the accept/size filtering; the plate and the file list are ours. */
export function FileUpload({ accept, multiple, onFilesChange, label, trigger }: FileUploadProps) {
  const { t } = useTranslation()
  const accepted = Object.keys(accept ?? {}).join(', ')

  if (trigger !== undefined) {
    return (
      <ArkFileUpload.Root
        accept={accept}
        maxFiles={multiple === true ? undefined : 1}
        onFileChange={(details) => {
          onFilesChange?.(details.acceptedFiles)
        }}
        className="contents"
      >
        <ArkFileUpload.Trigger asChild>{trigger}</ArkFileUpload.Trigger>
        <ArkFileUpload.HiddenInput />
      </ArkFileUpload.Root>
    )
  }

  return (
    <ArkFileUpload.Root
      accept={accept}
      maxFiles={multiple === true ? undefined : 1}
      onFileChange={(details) => {
        onFilesChange?.(details.acceptedFiles)
      }}
      className="space-y-2"
    >
      <ArkFileUpload.Dropzone className="border-border bg-surface-sunken hover:border-accent flex flex-col items-center justify-center gap-1 rounded border border-dashed px-4 py-6 text-center transition-colors">
        <Text as="span" tone="muted">
          {label ?? t('common.dropFile')}
        </Text>
        {accepted === '' ? null : (
          <Text as="span" tone="caption">
            {accepted}
          </Text>
        )}
      </ArkFileUpload.Dropzone>
      <ArkFileUpload.Context>
        {(upload) =>
          upload.acceptedFiles.length === 0 ? null : (
            <ArkFileUpload.ItemGroup className="space-y-1">
              {upload.acceptedFiles.map((file) => (
                <ArkFileUpload.Item
                  key={`${file.name}-${String(file.size)}`}
                  file={file}
                  className="border-border bg-surface flex items-center justify-between gap-2 rounded border px-2 py-1"
                >
                  <ArkFileUpload.ItemName className="text-text truncate text-sm" />
                  <ArkFileUpload.ItemDeleteTrigger className="text-text-muted hover:text-danger leading-none">
                    <X className="size-3" aria-hidden="true" strokeWidth={1.75} />
                  </ArkFileUpload.ItemDeleteTrigger>
                </ArkFileUpload.Item>
              ))}
            </ArkFileUpload.ItemGroup>
          )
        }
      </ArkFileUpload.Context>
      <ArkFileUpload.HiddenInput />
    </ArkFileUpload.Root>
  )
}
