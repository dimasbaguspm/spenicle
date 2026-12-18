import { Link } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { ActionBar } from '@/shared/ui/primitives/action-bar'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { cn } from '@/shared/lib/cn'

import { wizardStepIndex, wizardSteps, type WizardStep } from '../model/wizard'
import { WizardHeader } from './wizard-header'

/** The shared frame around every onboarding step: progress, the focus page, and the way forward. */
export function WizardFrame({
  step,
  children,
  onBack,
  onPrimary,
  primaryLabel,
  primaryLoading,
  primaryDisabled,
}: {
  step: WizardStep
  children: ReactNode
  onBack?: (() => void) | undefined
  onPrimary: () => void
  primaryLabel: string
  primaryLoading: boolean
  primaryDisabled?: boolean | undefined
}) {
  const { t } = useTranslation()
  const index = wizardStepIndex(step)
  const last = index === wizardSteps.length - 1

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 py-2 sm:gap-6 sm:py-4">
      <WizardHeader
        kicker={t('onboarding.kicker')}
        progress={t('onboarding.progress', { index: index + 1, total: wizardSteps.length })}
        steps={wizardSteps.map((item) => t(`onboarding.steps.${item}.short`))}
        activeIndex={index}
        stepsLabel={t('onboarding.stepsLabel')}
        action={
          <Link to="/dashboard" className={cn(buttonStyles({ tone: 'ghost', size: 'sm' }))}>
            {t('onboarding.skip')}
          </Link>
        }
      />

      {children}

      <ActionBar>
        {onBack === undefined ? null : (
          <Button tone="quiet" onClick={onBack} leadingIcon={ArrowLeft} disabled={primaryLoading}>
            {t('common.back')}
          </Button>
        )}
        <Button
          onClick={onPrimary}
          loading={primaryLoading}
          disabled={primaryDisabled === true}
          trailingIcon={last ? Check : ArrowRight}
          className="flex-1"
        >
          {primaryLabel}
        </Button>
      </ActionBar>
    </div>
  )
}
