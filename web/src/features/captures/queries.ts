// Effect stays where it already is: the form resolver, validating the one boundary a person
// types into. The fetch path stays plain async + TanStack Query, whose retry/stale/cache contract
// an Effect runtime would only have to be bridged back into — no concurrency or scopes gained.
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'

import {
  createCapture,
  downloadArtifact,
  listCaptures,
  reviewCapture,
  type CaptureFilters,
  type CaptureUpload,
} from './api'
import { queryClient } from '@/shared/api/query'
import type { CaptureReview } from '@/shared/api/types'
import { saveBlob } from '@/shared/lib/download'

export type { CaptureUpload } from './api'

type ReviewCaptureVars = {
  ref: string
  body: CaptureReview
}

export function useCaptures(filters: CaptureFilters = {}) {
  return useQuery({ queryKey: ['captures', filters], queryFn: () => listCaptures(filters) })
}

/** The queue, a cursor at a time; the previous view's rows stay until the next page lands. */
export function useCapturePages(filters: Omit<CaptureFilters, 'cursor'>) {
  return useInfiniteQuery({
    queryKey: ['captures', 'pages', filters],
    queryFn: ({ pageParam }) =>
      listCaptures({ ...filters, ...(pageParam === undefined ? {} : { cursor: pageParam }) }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.next_cursor,
    placeholderData: keepPreviousData,
  })
}

export function useReviewCapture() {
  return useMutation({
    mutationFn: ({ ref, body }: ReviewCaptureVars) => reviewCapture(ref, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['captures'] })
      await queryClient.invalidateQueries({ queryKey: ['entries'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
      await queryClient.invalidateQueries({ queryKey: ['notes'] })
    },
  })
}

/** A photo, a statement or a line of dictation: the capture is queued, never posted. */
export function useQueueCapture() {
  return useMutation({
    mutationFn: (input: CaptureUpload) => createCapture(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['captures'] })
    },
  })
}

/**
 * The document a reviewer is judging, as an object URL. The URL is the data: one stable string per
 * capture, so nothing has to be kept in step with a blob in state.
 *
 * `enabled` is the gate, not a hint: the artifact row is written before the create answers, so a
 * capture that has a document always has it, and a capture that does not (a dictation, something
 * typed) never grows one. Asking anyway costs a 404 on every visit to a capture that arrived as
 * words, so the route only asks when there is something to ask for — and one refusal is an answer,
 * not a transient failure, so it is not retried.
 */
export function useCaptureArtifactURL(captureRef: string, enabled: boolean) {
  return useQuery({
    queryKey: ['artifact', captureRef],
    queryFn: async () => {
      const file = await downloadArtifact(captureRef)

      return URL.createObjectURL(file.blob)
    },
    enabled,
    retry: false,
    staleTime: Infinity,
  })
}

/** Saving the reviewer's own copy of the evidence. */
export function useSaveArtifact() {
  return useMutation({
    mutationFn: async (captureRef: string) => {
      const file = await downloadArtifact(captureRef)

      saveBlob(file.blob, file.filename)
    },
  })
}
