import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { Drawer } from '@/shared/ui/primitives/drawer'
import { Text } from '@/shared/ui/primitives/text'

export type AppearanceStep = 'icon' | 'color'

export function AppearanceDialogs({
  desktop,
  open,
  onOpenChange,
  step,
  onStep,
  iconPicker,
  colorPicker,
  previewCard,
  applyDisabled,
  applyLoading,
  onReset,
  onApply,
}: {
  desktop: boolean
  open: boolean
  onOpenChange: (next: boolean) => void
  step: AppearanceStep
  onStep: (next: AppearanceStep) => void
  iconPicker: ReactNode
  colorPicker: ReactNode
  previewCard: ReactNode
  applyDisabled: boolean
  applyLoading: boolean
  onReset: () => void
  onApply: () => void
}) {
  const { t } = useTranslation()
  const resetButton = (
    <Button tone="ghost" size="sm" onClick={onReset}>
      {t('appearance.useDefault')}
    </Button>
  )
  const applyButton = (
    <Button size="sm" loading={applyLoading} disabled={applyDisabled} onClick={onApply}>
      {t('appearance.apply')}
    </Button>
  )

  return desktop ? (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('appearance.dialogTitle')}
      description={t('appearance.dialogBody')}
      trigger={<span className="hidden" />}
      size="lg"
      footer={
        <>
          {resetButton}
          {applyButton}
        </>
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)_18rem] gap-6">
        <div className="min-w-0">{iconPicker}</div>
        <aside className="space-y-5">
          {previewCard}
          {colorPicker}
        </aside>
      </div>
    </Dialog>
  ) : (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      label={t('appearance.dialogTitle')}
      side="bottom"
      trigger={<span className="hidden" />}
    >
      <div className="flex flex-col gap-4">
        <Text as="p" tone="muted" className="text-sm">
          {t('appearance.dialogBody')}
        </Text>
        {previewCard}
        {step === 'icon' ? iconPicker : colorPicker}
        <div className="border-border sticky bottom-0 z-10 mt-1 flex items-center justify-between gap-2 border-t bg-surface pt-3 pb-1">
          {resetButton}
          <div className="flex items-center gap-2">
            {step === 'color' ? (
              <Button
                tone="quiet"
                size="sm"
                onClick={() => {
                  onStep('icon')
                }}
              >
                {t('common.back')}
              </Button>
            ) : null}
            {step === 'icon' ? (
              <Button
                size="sm"
                onClick={() => {
                  onStep('color')
                }}
              >
                {t('appearance.next')}
              </Button>
            ) : (
              applyButton
            )}
          </div>
        </div>
      </div>
    </Drawer>
  )
}
