import { useMutation, useQuery } from '@tanstack/react-query'
import { Eye } from 'lucide-react'
import { useState } from 'react'

import { downloadArtifact } from '@/api/captures'
import { Button } from '@/components/primitives/button'
import { Dialog } from '@/components/primitives/dialog'
import { Text } from '@/components/primitives/text'
import { DateFormat, formatDate } from '@/lib/date'
import { saveBlob } from '@/lib/download'

/**
 * Where a capture came from, said first and shown when it is an image: the bytes the reviewer is
 * judging, at thumbnail size, with one Show that opens the file whole. The download stays beside
 * it, because the reviewer's copy is the evidence.
 */
export function CaptureSource({
  captureRef,
  kind,
  receivedAt,
  rail,
  model,
  text,
}: {
  captureRef: string
  kind: string
  receivedAt: string | undefined
  rail: string | undefined
  model: string | undefined
  /** the words that arrived with it, when there were any: a share sheet or a dictation */
  text: string | undefined
}) {
  const image = kind === 'image'
  const artifact = useQuery({
    // the object URL is the data: one stable string per capture, no state to keep in step
    queryKey: ['artifact', captureRef],
    queryFn: async () => {
      const file = await downloadArtifact(captureRef)

      return URL.createObjectURL(file.blob)
    },
    enabled: image,
    staleTime: Infinity,
  })

  const url = artifact.data
  const [open, setOpen] = useState(false)

  const save = useMutation({
    mutationFn: () => downloadArtifact(captureRef),
    onSuccess: (file) => {
      saveBlob(file.blob, file.filename)
    },
  })

  return (
    <section className="border-border bg-surface-sunken space-y-4 rounded-lg border p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Text as="p" tone="section">
            Source
          </Text>
          <Text as="p" tone="body" className="text-sm">
            {image ? 'A photo or screenshot arrived' : `A ${kind} arrived`}
            {receivedAt === undefined ? '' : ` on ${formatDate(receivedAt, DateFormat.Timestamp)}`}
            {rail === undefined ? '' : `, read by ${rail}`}
            {model === undefined ? '' : ` (${model})`}.
          </Text>
        </div>

        <div className="flex items-center gap-2">
          {image && url === undefined ? null : (
            <Dialog
              size="full"
              open={open}
              onOpenChange={setOpen}
              title="What was uploaded"
              trigger={
                <Button tone="quiet" size="sm">
                  <Eye className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
                  Show
                </Button>
              }
              footer={
                <Button
                  tone="quiet"
                  size="sm"
                  loading={save.isPending}
                  onClick={() => {
                    save.mutate()
                  }}
                >
                  Download file
                </Button>
              }
            >
              {url === undefined ? (
                <Text as="p" tone="muted">
                  Reading the file.
                </Text>
              ) : (
                <img
                  src={url}
                  alt="The capture as it was uploaded"
                  className="bg-surface max-h-[78vh] w-full rounded-md object-contain"
                />
              )}
            </Dialog>
          )}

          <Button
            tone="ghost"
            size="sm"
            loading={save.isPending}
            onClick={() => {
              save.mutate()
            }}
          >
            Download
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
          aria-label="Show the uploaded file"
        >
          <img
            src={url}
            alt="The capture as it was uploaded"
            className="border-border bg-surface max-h-56 w-full rounded-md border object-contain"
          />
        </button>
      ) : null}

      {artifact.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {artifact.error.message}
        </Text>
      )}

      {save.error === null ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {save.error.message}
        </Text>
      )}
    </section>
  )
}
