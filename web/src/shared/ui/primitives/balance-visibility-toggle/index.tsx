import { Eye, EyeOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { cn } from '@/shared/lib/cn'

type BalanceVisibilityToggleProps = {
  hidden: boolean
  onToggle: () => void
  className?: string | undefined
}

/** One eye button for the whole app; presses toggle every balance figure at once. */
export function BalanceVisibilityToggle({
  hidden,
  onToggle,
  className,
}: BalanceVisibilityToggleProps) {
  const { t } = useTranslation()
  const label = hidden ? t('balance.show') : t('balance.hide')

  return (
    <Button
      tone="ghost"
      size="sm"
      className={cn('px-2', className)}
      aria-label={label}
      title={label}
      aria-pressed={hidden}
      onClick={onToggle}
    >
      {hidden ? (
        <EyeOff className="size-4" aria-hidden="true" strokeWidth={1.75} />
      ) : (
        <Eye className="size-4" aria-hidden="true" strokeWidth={1.75} />
      )}
    </Button>
  )
}
