import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react'

import { Button } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'

import { IntakeStage } from './intake-stage'

/**
 * The hand-off screen: what the intake says while it holds the file or the sentence, and what it says
 * when it could not. A capture that lands opens its own page — the next question about a receipt is
 * what the receipt says, and that answer belongs to the capture — while a failure keeps the screen
 * and offers the same file again, because retaking a photograph is the expensive way to retry.
 */
export function IntakeProgress({
  title,
  caption,
  error,
  onRetry,
  onBack,
}: {
  title: string
  caption: string
  error: string | undefined
  onRetry: () => void
  onBack: () => void
}) {
  const failed = error !== undefined

  return (
    <IntakeStage>
      <div className="flex flex-1 flex-col items-center justify-center gap-7 px-8 text-center">
        {failed ? (
          <AlertTriangle className="text-cherry-300 size-9" aria-hidden="true" strokeWidth={1.5} />
        ) : (
          <div className="relative flex size-16 items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute size-16 animate-ping rounded-full bg-white/15"
            />
            <span aria-hidden="true" className="bg-porcelain-50 size-3 rounded-full" />
          </div>
        )}

        <div className="space-y-2">
          <Text as="p" aria-live="polite" className="text-lg text-white/95">
            {failed ? 'That did not go through' : title}
          </Text>
          <Text
            as="p"
            tone="caption"
            className="mx-auto max-w-xs text-[0.8125rem] leading-relaxed text-white/50"
          >
            {failed ? error : caption}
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
        ) : null}
      </div>
    </IntakeStage>
  )
}
