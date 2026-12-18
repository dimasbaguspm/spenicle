import {
  ArrowDown,
  BookOpen,
  Camera,
  Check,
  ClipboardCheck,
  FileText,
  Keyboard,
  Mail,
  Mic,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'

import { StepIntro, StepSpread } from './step-spread'

/** Step 2: capture is not the ledger yet — three ways in, one review step, one approved entry. */
export function CaptureStep() {
  const { t } = useTranslation()

  const intakes: readonly { Icon: LucideIcon; title: string; hint: string }[] = [
    {
      Icon: Keyboard,
      title: t('entry.intake.type'),
      hint: t('entry.composeForm.whatWasItPlaceholder'),
    },
    { Icon: Camera, title: t('entry.intake.snap'), hint: t('onboarding.capture.snapHint') },
    { Icon: Mic, title: t('entry.intake.say'), hint: t('onboarding.capture.sayHint') },
  ]
  const points = [
    t('onboarding.capture.point1'),
    t('onboarding.capture.point2'),
    t('onboarding.capture.point3'),
  ]

  return (
    <StepSpread
      visual={
        <div className="flex h-full flex-col justify-center gap-2.5">
          <div className="grid gap-2">
            {intakes.map(({ Icon, title, hint }) => (
              <div
                key={title}
                className="border-border bg-surface/75 flex items-center gap-3 rounded-lg border p-3"
              >
                <span className="border-border bg-surface-sunken text-accent flex size-9 shrink-0 items-center justify-center rounded-md border">
                  <Icon className="size-4" aria-hidden="true" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <Text as="p" tone="body" className="font-medium">
                    {title}
                  </Text>
                  <Text as="p" tone="caption" className="text-text-faint truncate">
                    {hint}
                  </Text>
                </div>
              </div>
            ))}
          </div>

          <ArrowDown
            className="text-text-faint mx-auto size-4"
            aria-hidden="true"
            strokeWidth={1.75}
          />

          <div className="border-accent/35 bg-accent/8 space-y-2.5 rounded-lg border p-3.5">
            <div className="flex items-center gap-2">
              <ClipboardCheck
                className="text-accent size-4 shrink-0"
                aria-hidden="true"
                strokeWidth={1.75}
              />
              <Text as="p" tone="body" className="font-medium">
                {t('onboarding.capture.reviewTitle')}
              </Text>
              <span className="border-border bg-surface/70 text-text-muted ml-auto rounded-full border px-2 py-0.5 text-[0.625rem]">
                {t('onboarding.capture.needsCheck')}
              </span>
            </div>
            <div className="border-border bg-surface/75 flex items-center justify-between gap-3 rounded-md border px-3 py-2">
              <span className="text-text truncate text-sm font-medium">
                {t('onboarding.examples.shop')}
              </span>
              <Text as="span" tone="figure" className="shrink-0 text-xs">
                {t('onboarding.examples.amount185000')}
              </Text>
            </div>
            <Text as="p" tone="caption" className="text-text-muted">
              {t('onboarding.capture.reviewHint')}
            </Text>
          </div>

          <ArrowDown
            className="text-text-faint mx-auto size-4"
            aria-hidden="true"
            strokeWidth={1.75}
          />

          <div className="border-border bg-surface/75 flex items-center justify-between gap-3 rounded-lg border p-3.5">
            <span className="flex min-w-0 items-center gap-2.5">
              <BookOpen
                className="text-accent size-4 shrink-0"
                aria-hidden="true"
                strokeWidth={1.75}
              />
              <span className="min-w-0 space-y-0.5">
                <Text as="p" tone="body" className="truncate font-medium">
                  {t('onboarding.examples.daily')}
                </Text>
                <Text as="p" tone="caption" className="text-text-faint">
                  {t('onboarding.capture.ledgerHint')}
                </Text>
              </span>
            </span>
            <Text as="span" tone="figure" className="shrink-0 text-xs sm:text-sm">
              {t('onboarding.examples.out185000')}
            </Text>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <StepIntro title={t('onboarding.capture.title')}>
          {t('onboarding.capture.description')}
        </StepIntro>

        <ul className="space-y-3">
          {points.map((point) => (
            <li key={point} className="flex items-start gap-2.5 text-sm">
              <span className="border-accent/40 bg-accent/10 text-accent mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border">
                <Check className="size-3" aria-hidden="true" strokeWidth={2} />
              </span>
              <span className="text-text-muted leading-relaxed">{point}</span>
            </li>
          ))}
        </ul>

        <div className="border-border bg-surface-sunken/30 space-y-2.5 rounded-lg border p-3.5">
          <Text as="p" tone="section" className="text-text-faint">
            {t('onboarding.capture.alsoTitle')}
          </Text>
          <div className="flex flex-wrap gap-2">
            <span className="border-border bg-surface/70 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs">
              <Mail className="text-text-muted size-3.5" aria-hidden="true" strokeWidth={1.75} />
              {t('onboarding.capture.mailbox')}
            </span>
            <span className="border-border bg-surface/70 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs">
              <FileText
                className="text-text-muted size-3.5"
                aria-hidden="true"
                strokeWidth={1.75}
              />
              {t('onboarding.capture.imports')}
            </span>
          </div>
          <Text as="p" tone="caption" className="text-text-muted">
            {t('onboarding.capture.alsoHint')}
          </Text>
        </div>
      </div>
    </StepSpread>
  )
}
