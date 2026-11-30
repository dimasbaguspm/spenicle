// Effect stays where it already is: the form resolver, validating the one boundary a person
// types into. The fetch path stays plain async + TanStack Query, whose retry/stale/cache contract
// an Effect runtime would only have to be bridged back into — no concurrency or scopes gained.
import { useMutation, useQuery } from '@tanstack/react-query'

import {
  createCapture,
  downloadArtifact,
  listCaptures,
  parkCapture,
  reviewCapture,
  type CaptureFilters,
  type CaptureUpload,
} from '@/api/captures'
import { queryClient } from '@/api/query'
import type { CaptureReview } from '@/api/types'
import { saveBlob } from '@/lib/download'

type ReviewCaptureVars = {
  ref: string
  body: CaptureReview
}

export function useCaptures(filters: CaptureFilters = {}) {
  return useQuery({ queryKey: ['captures', filters], queryFn: () => listCaptures(filters) })
}

export function useReviewCapture() {
  return useMutation({
    mutationFn: ({ ref, body }: ReviewCaptureVars) => reviewCapture(ref, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['captures'] })
      await queryClient.invalidateQueries({ queryKey: ['entries'] })
      await queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
  })
}

/** A photo, a statement or a share: the document is stored and the capture is queued behind it. */
export function useQueueCapture() {
  return useMutation({
    mutationFn: (input: CaptureUpload) => createCapture(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['captures'] })
    },
  })
}

/** Say it instead: the words are sealed on the capture, and the same worker rail reads them. */
export function useParkCapture() {
  return useMutation({
    mutationFn: (input: { kind: string; rawText: string }) => parkCapture(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['captures'] })
    },
  })
}

/**
 * The document a reviewer is judging, as an object URL. The URL is the data: one stable string per
 * capture, so nothing has to be kept in step with a blob in state.
 */
export function useCaptureArtifactURL(captureRef: string, enabled: boolean) {
  return useQuery({
    queryKey: ['artifact', captureRef],
    queryFn: async () => {
      const file = await downloadArtifact(captureRef)

      return URL.createObjectURL(file.blob)
    },
    enabled,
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
