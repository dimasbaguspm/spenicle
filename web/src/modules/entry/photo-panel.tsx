import { useEffect, useState } from 'react'

import { Button } from '@/components/primitives/button'
import { FileUpload } from '@/components/primitives/file-upload'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { formatBytes } from '@/lib/text'
import { CameraShot, cameraSupported } from '@/components/primitives/camera-shot'

export function PhotoPanel({
  maxBytes,
  extractionEnabled,
  pending,
  error,
  onQueue,
}: {
  /** the upload ceiling the API published, so an oversized photo is refused before it is sent */
  maxBytes: number
  extractionEnabled: boolean
  pending: boolean
  error: string | undefined
  onQueue: (file: File) => void
}) {
  const max = maxBytes
  const [shot, setShot] = useState<File>()
  const [preview, setPreview] = useState('')
  const oversized = shot !== undefined && max > 0 && shot.size > max

  useEffect(() => {
    return () => {
      if (preview !== '') {
        URL.revokeObjectURL(preview)
      }
    }
  }, [preview])

  const take = (file: File) => {
    setShot(file)
    setPreview(URL.createObjectURL(file))
  }

  const discard = () => {
    if (preview !== '') {
      URL.revokeObjectURL(preview)
    }

    setPreview('')
    setShot(undefined)
  }

  const queue = () => {
    if (shot === undefined) {
      return
    }

    onQueue(shot)
  }

  return (
    <Panel>
      <form
        className="space-y-4 p-5 sm:p-6"
        onSubmit={(event) => {
          event.preventDefault()
          queue()
        }}
      >
        {extractionEnabled ? null : (
          <Text as="p" tone="caption" className="text-text-muted">
            No extraction rail is configured, so the picture is kept and the entry is typed. Set
            SNAPTOJSON_API_KEY to have the receipt read for you.
          </Text>
        )}

        {shot === undefined || preview === '' ? (
          <div className="space-y-3">
            {cameraSupported() ? <CameraShot onCapture={take} /> : null}
            <FileUpload
              accept={{
                'image/*': ['.png', '.jpg', '.jpeg', '.heic', '.webp'],
                'application/pdf': ['.pdf'],
              }}
              label={
                cameraSupported()
                  ? 'Or pick a photo, or a PDF statement'
                  : 'Take a photo, or pick a photo or a PDF'
              }
              onFilesChange={(files) => {
                const file = files[0]

                if (file !== undefined) {
                  take(file)
                }
              }}
            />
          </div>
        ) : (
          <div className="space-y-3">
            <img
              src={preview}
              alt="The receipt you took"
              className="bg-surface-sunken max-h-[58dvh] w-full rounded-lg object-contain sm:max-h-96"
            />
            {oversized ? (
              <Text as="p" tone="caption" className="text-danger" role="alert">
                {formatBytes(shot.size)} is over this instance's {formatBytes(max)} limit for one
                file.
              </Text>
            ) : null}

            <Button tone="quiet" size="sm" onClick={discard}>
              Take another
            </Button>
          </div>
        )}

        <Button
          type="submit"
          size="lg"
          block
          loading={pending}
          disabled={shot === undefined || oversized}
        >
          {pending ? 'Queueing' : 'Queue capture'}
        </Button>

        {error === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {error}
          </Text>
        )}
      </form>
    </Panel>
  )
}

/**
 * The voice path: a record button that dictates into the box below, with the words arriving as you
 * speak and settling when you pause. The audio is never kept — the recogniser lives in the browser,
 * and what the queue receives is the sentence, editable, exactly like something typed. A device
 * without a recogniser simply does not get the button; the box still works.
 */
