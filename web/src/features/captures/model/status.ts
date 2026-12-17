import type { TFunction } from 'i18next'

import { absent } from '@/shared/lib/text'

export type CaptureStatusInfo = {
  key: string
  label: string
  note: string
  tone: string
}

const labels: Record<string, string> = {
  pending: 'capture.status.pending',
  duplicate: 'capture.status.duplicate',
  failed: 'capture.status.failed',
  extracting: 'capture.status.extracting',
  approved: 'capture.status.approved',
  rejected: 'capture.status.rejected',
}

const notes: Record<string, string> = {
  pending: 'capture.status.pendingNote',
  duplicate: 'capture.status.duplicateNote',
  failed: 'capture.status.failedNote',
  extracting: 'capture.status.extractingNote',
  approved: 'capture.status.approvedNote',
  rejected: 'capture.status.rejectedNote',
}

const tones: Record<string, string> = {
  pending: 'text-warning',
  duplicate: 'text-warning',
  failed: 'text-danger',
  extracting: 'text-info',
  approved: 'text-success',
  rejected: 'text-text-muted',
}

export const captureNeedsReview = new Set(['pending', 'duplicate', 'failed'])

/** One capture's state in plain words: what it means and what a person can do about it. */
export function captureStatus(status: string | undefined, t: TFunction): CaptureStatusInfo {
  const key = status ?? ''
  const labelKey = labels[key]
  const noteKey = notes[key]

  return {
    key,
    label: labelKey === undefined ? absent : t(labelKey as never),
    note: noteKey === undefined ? '' : t(noteKey as never),
    tone: tones[key] ?? 'text-text-muted',
  }
}
