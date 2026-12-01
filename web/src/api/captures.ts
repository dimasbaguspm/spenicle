import { api } from './client'
import { apiError } from './error'
import type { Capture, CaptureApproval, CaptureReview, Paged, Paths } from './types'

type CapturesPage = Paths['/api/captures']['get']['responses'][200]['content']['application/json']

export type CaptureFilters = NonNullable<Paths['/api/captures']['get']['parameters']['query']>

export type CaptureList = Paged<CapturesPage, 'captures', Capture>

/** `approve` answers the capture and the entry it posted, a rejection answers the capture. */
export type CaptureReviewResult = Capture | CaptureApproval

export async function listCaptures(filters: CaptureFilters = {}): Promise<CaptureList> {
  const { data, error, response } = await api.GET('/api/captures', { params: { query: filters } })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as CaptureList
}

export async function reviewCapture(
  ref: string,
  body: CaptureReview,
): Promise<CaptureReviewResult> {
  const { data, error, response } = await api.PATCH('/api/captures/{ref}', {
    params: { path: { ref } },
    body,
  })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as CaptureReviewResult
}

/** What a client can hand the intake: a document, the words beside it, or both. */
export type CaptureUpload = {
  /** the photo, the statement: absent for something dictated or typed */
  file?: File | undefined
  /** `image`, `statement`, `manual` — what the queue shows beside the row */
  kind?: string | undefined
  rawText?: string | undefined
}

/**
 * The one write that queues a capture, and the one multipart-shaped body in the app. A capture with
 * a file is `multipart/form-data`; one without is the same fields as JSON. Both answer the capture
 * and both read the error envelope the same way, so a screen never learns which transport ran.
 */
export async function createCapture(input: CaptureUpload): Promise<Capture> {
  const fields = {
    ...(input.kind === undefined ? {} : { kind: input.kind }),
    ...(input.rawText === undefined ? {} : { raw_text: input.rawText }),
  }

  // one call, two encoders: the typed client owns the path, the cookie and the error envelope, and
  // only the multipart encoder is ours — a File cannot be represented in JSON
  const { data, error, response } = await api.POST('/api/captures', {
    body: input.file === undefined ? fields : ({ ...fields, file: input.file } as never),
    ...(input.file === undefined
      ? {}
      : {
          bodySerializer: () => {
            const form = new FormData()
            form.set('file', input.file as File)

            for (const [key, value] of Object.entries(fields)) {
              form.set(key, value)
            }

            return form
          },
        }),
  })

  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as Capture
}

/** A download is a blob and the name the API put on it: `<a download>` would arrive unauthenticated. */
export type ArtifactFile = {
  blob: Blob
  filename: string
}

/**
 * The document behind a capture, byte for byte as it was uploaded. The file is the reviewer's only
 * source of truth, so a capture with no artifact answers `404` and a reclaimed one `410`, and both
 * reach the screen as the API worded them.
 */
export async function downloadArtifact(ref: string): Promise<ArtifactFile> {
  const response = await fetch(`/api/captures/${ref}/artifact`, {})

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    throw apiError(response.status, payload)
  }

  const disposition = response.headers.get('Content-Disposition') ?? ''
  const named = /filename="([^"]+)"/.exec(disposition)

  return { blob: await response.blob(), filename: named?.[1] ?? `capture-${ref}` }
}
