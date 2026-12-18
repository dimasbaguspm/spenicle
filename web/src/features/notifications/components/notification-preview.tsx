import { animate } from 'animejs'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { Brand } from '@/app/layouts/brand'
import { usePalette } from '@/app/providers'
import { Text } from '@/shared/ui/primitives/text'

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** A live OS-style preview of the push notification this device will show in the current palette. */
export function NotificationPreview() {
  const { t } = useTranslation()
  const { palette } = usePalette()
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = card.current

    if (node === null || reducedMotion()) {
      return
    }

    node.dataset.palette = palette
    animate(node, {
      opacity: [0, 1],
      translateY: [10, 0],
      scale: [0.97, 1],
      duration: 420,
      ease: 'out(3)',
    })
  }, [palette])

  const action =
    'border-border text-text-muted hover:border-border-strong hover:text-text rounded-full border px-3 py-1 text-xs transition-colors'

  return (
    <div className="space-y-2">
      <Text as="p" tone="section" className="text-text-faint">
        {t('settings.notifications.preview.label')}
      </Text>
      <div
        ref={card}
        className="border-border bg-surface-raised/80 mx-auto flex max-w-md items-start gap-3 rounded-2xl border p-3.5 shadow-ui-panel backdrop-blur-sm"
      >
        <span className="bg-surface border-border flex size-10 shrink-0 items-center justify-center rounded-xl border">
          <Brand size="sm" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <Text as="span" tone="body" className="truncate font-medium">
              {t('settings.notifications.preview.title')}
            </Text>
            <Text as="span" tone="caption" className="text-text-faint shrink-0">
              {t('settings.notifications.preview.now')}
            </Text>
          </div>
          <Text as="p" tone="caption" className="text-text-muted leading-relaxed">
            {t('settings.notifications.preview.body')}
          </Text>
          <div className="flex items-center gap-2 pt-1">
            <span className={action}>{t('settings.notifications.preview.review')}</span>
            <span className={action}>{t('settings.notifications.preview.draft')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
