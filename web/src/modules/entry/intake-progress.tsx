import { AlertTriangle, ArrowLeft, ReceiptText, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'

import { IntakeStage } from './intake-stage'

/**
 * The hand-off screen: the second or two between sending something and holding a draft. It says
 * what is being done, it moves while it happens, and it promises the one thing a person wants to
 * know — that there is nothing to press.
 *
 * It wears the page's own paper rather than a camera's darkness: the wait happens inside the
 * ledger, not inside a viewfinder, and a black plate for a receipt that has already been taken
 * reads as a hole in the screen it just left.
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
  const { t } = useTranslation()
  const failed = error !== undefined
  const words: { title: string; caption: string } = {
    title: t(kind === 'photo' ? 'entry.intake.reading' : 'entry.intake.listening'),
    caption: t(kind === 'photo' ? 'entry.intake.readingCaption' : 'entry.intake.listeningCaption'),
  }

  return (
    <IntakeStage>
      <div className="flex flex-1 flex-col items-center justify-center gap-8 px-8 text-center">
        {failed ? (
          <div className="border-danger/40 bg-danger/10 flex size-24 items-center justify-center rounded-2xl border">
            <AlertTriangle className="text-danger size-9" aria-hidden="true" strokeWidth={1.5} />
          </div>
        ) : (
          <ScanPlate />
        )}

        <div className="space-y-2.5">
          <Text as="p" aria-live="polite" className="text-text text-lg">
            {failed ? t('entry.intake.failed') : words.title}
          </Text>
          <Text
            as="p"
            tone="caption"
            className="text-text-muted mx-auto max-w-xs text-[0.8125rem] leading-relaxed"
          >
            {failed ? error : words.caption}
          </Text>
        </div>

        {failed ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button leadingIcon={RotateCcw} className="rounded-full px-5" onClick={onRetry}>
              {t('entry.intake.sendAgain')}
            </Button>
            <Button
              tone="quiet"
              leadingIcon={ArrowLeft}
              className="rounded-full px-5"
              onClick={onBack}
            >
              {t('common.back')}
            </Button>
          </div>
        ) : (
          <>
            <ThinkingDots />
            <Text as="p" tone="caption" className="text-text-faint max-w-[16rem] text-[0.6875rem]">
              {t('entry.intake.nothingToPress')}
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
    <div className="border-border bg-surface relative flex size-24 items-center justify-center overflow-hidden rounded-2xl border">
      <ReceiptText className="text-text-faint size-9" aria-hidden="true" strokeWidth={1.4} />
      <span
        aria-hidden="true"
        className="scan-beam via-accent/30 absolute inset-x-0 h-14 bg-gradient-to-b from-transparent to-transparent"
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
          className="thinking-dot bg-accent/70 size-1.5 rounded-full"
          style={{ animationDelay: `${String(dot * 160)}ms` }}
        />
      ))}
    </div>
  )
}
