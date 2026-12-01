import { AlertTriangle, ArrowLeft, ReceiptText, RotateCcw } from 'lucide-react'

import { Button } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'

import { IntakeStage } from './intake-stage'

/** What a hand-off is doing, said in the screen's own words rather than the rail's. */
const copy = {
  photo: {
    title: 'Reading your receipt',
    caption:
      'We are finding the shop, the day and the amounts, so the draft is half-written by the time it reaches you.',
  },
  voice: {
    title: 'Making sense of what you said',
    caption: 'We are turning the sentence into money out, a payee and a day.',
  },
} as const

/**
 * The hand-off screen: the second or two between sending something and holding a draft. It says
 * what is being done, it moves while it happens, and it promises the one thing a person wants to
 * know — that there is nothing to press.
 *
 * A capture that lands opens its own page: the next question about a receipt is what the receipt
 * says, and that answer belongs to the capture. A failure keeps the screen, says what the server
 * said, and offers the same file again, because retaking a photograph is the expensive way to retry.
 */
export function IntakeProgress({
  kind,
  error,
  onRetry,
  onBack,
}: {
  kind: 'photo' | 'voice'
  error: string | undefined
  onRetry: () => void
  onBack: () => void
}) {
  const failed = error !== undefined
  const words = copy[kind]

  return (
    <IntakeStage>
      <div className="flex flex-1 flex-col items-center justify-center gap-8 px-8 text-center">
        {failed ? (
          <div className="border-cherry-400/40 bg-cherry-900/30 flex size-24 items-center justify-center rounded-2xl border">
            <AlertTriangle
              className="text-cherry-300 size-9"
              aria-hidden="true"
              strokeWidth={1.5}
            />
          </div>
        ) : (
          <ScanPlate />
        )}

        <div className="space-y-2.5">
          <Text as="p" aria-live="polite" className="text-lg text-white/95">
            {failed ? 'That did not go through' : words.title}
          </Text>
          <Text
            as="p"
            tone="caption"
            className="mx-auto max-w-xs text-[0.8125rem] leading-relaxed text-white/55"
          >
            {failed ? error : words.caption}
          </Text>
        </div>

        {failed ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              leadingIcon={RotateCcw}
              className="bg-porcelain-50 text-ink-950 border-porcelain-100 hover:bg-white rounded-full px-5"
              onClick={onRetry}
            >
              Send it again
            </Button>
            <Button
              tone="quiet"
              leadingIcon={ArrowLeft}
              className="border-white/25 bg-white/10 text-white/90 hover:bg-white/20 rounded-full px-5"
              onClick={onBack}
            >
              Back
            </Button>
          </div>
        ) : (
          <>
            <ThinkingDots />
            <Text as="p" tone="caption" className="max-w-[16rem] text-[0.6875rem] text-white/30">
              Nothing to press here. The capture opens itself the moment the draft lands.
            </Text>
          </>
        )}
      </div>
    </IntakeStage>
  )
}

/** A receipt under a beam: the one image that says "something is being read" without a spinner. */
function ScanPlate() {
  return (
    <div className="relative flex size-24 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white/[0.04]">
      <ReceiptText className="size-9 text-white/30" aria-hidden="true" strokeWidth={1.4} />
      <span
        aria-hidden="true"
        className="scan-beam absolute inset-x-0 h-14 bg-gradient-to-b from-transparent via-white/35 to-transparent"
      />
    </div>
  )
}

/** Three dots that think in turn, so the wait has a heartbeat instead of a frozen dot. */
function ThinkingDots() {
  return (
    <div aria-hidden="true" className="flex items-center gap-1.5">
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className="thinking-dot bg-porcelain-100 size-1.5 rounded-full"
          style={{ animationDelay: `${String(dot * 160)}ms` }}
        />
      ))}
    </div>
  )
}
